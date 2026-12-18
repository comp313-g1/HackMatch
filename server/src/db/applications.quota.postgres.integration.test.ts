/**
 * US-018 / #460: run with RUN_DB_INTEGRATION=1 and US018_POSTGRES_PORT set,
 * using npm run test --prefix server -- applications.quota.postgres.integration.test.ts.
 * Use disposable PostgreSQL on 127.0.0.1 with anon, authenticated and service_role
 * roles. The login (US018_POSTGRES_USER, default postgres, and optional
 * US018_POSTGRES_PASSWORD) must be able to create a database from template0.
 */
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { Client } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MAX_PENDING_APPLICATIONS } from './applicationModel.js';

const port = process.env.US018_POSTGRES_PORT;
const migrations = [
  '0001_create_participants_table.sql',
  '0005_create_pending_event_submissions.sql',
  '0007_create_events_table.sql',
  '0010_add_participant_suspension.sql',
  '0011_create_team_recruitment_tables.sql',
  '0018_create_team_invitation_issuance.sql',
  '0023_create_team_application_model.sql',
  '0024_withdraw_team_application.sql',
  '0025_prioritize_application_submission_errors.sql',
  '0044_extend_participant_notifications_for_notification_center.sql',
  '0069_enforce_platform_application_quota.sql',
];

type Team = { teamId: string; vacancyId: string; eventId: string; ownerId: string };
type Submission = {
  application: { id: string; status: string; team_id: string };
  pendingCount: number;
  pendingCountForEvent: number;
};

describe.skipIf(process.env.RUN_DB_INTEGRATION !== '1' || !port)(
  'US-018 platform-wide application quota on PostgreSQL (#460)',
  () => {
    const database = 'us018_quota_' + randomUUID().replaceAll('-', '');
    const clients: Client[] = [];
    let admin: Client;
    let db: Client;
    let created = false;

    async function connect(dbName: string) {
      const client = new Client({
        host: '127.0.0.1',
        port: Number(port),
        user: process.env.US018_POSTGRES_USER || 'postgres',
        password: process.env.US018_POSTGRES_PASSWORD || '',
        database: dbName,
        ssl: false,
        connectionTimeoutMillis: 3_000,
        statement_timeout: 10_000,
        lock_timeout: 7_000,
        idle_in_transaction_session_timeout: 12_000,
        options: '-c default_transaction_isolation=read\\ committed',
      });
      clients.push(client);
      await client.connect();
      return client;
    }

    beforeAll(async () => {
      if (!Number.isInteger(Number(port)) || Number(port) < 1 || Number(port) > 65535) {
        throw new Error('US018_POSTGRES_PORT must be a valid port for local PostgreSQL.');
      }
      admin = await connect('postgres');
      // All migrations and fixtures go into a new database, including on local Supabase.
      await admin.query('CREATE DATABASE ' + database + ' TEMPLATE template0');
      created = true;
      db = await connect(database);
      for (const migration of migrations) {
        const file = new URL('../../../supabase/migrations/' + migration, import.meta.url);
        await db.query(await readFile(file, 'utf8'));
      }
    }, 30_000);

    afterAll(async () => {
      try {
        await Promise.all(clients.filter(client => client !== admin).map(client => client.end()));
      } finally {
        try {
          if (created) await admin.query('DROP DATABASE ' + database + ' WITH (FORCE)');
        } finally {
          await admin?.end();
        }
      }
    }, 20_000);

    async function createParticipant(label: string) {
      const key = label + '-' + randomUUID();
      const result = await db.query<{ id: string }>(
        `INSERT INTO participants (firebase_uid, email, full_name, is_verified)
         VALUES ($1, $2, $3, true) RETURNING id`,
        [key, key + '@example.com', label]
      );
      return result.rows[0].id;
    }

    async function createTeams(count: number) {
      const teams: Team[] = [];
      for (let i = 0; i < count; i++) {
        const label = 'Quota Team ' + i;
        const ownerId = await createParticipant(label + ' owner');
        const url = 'https://hackmatch.internal/events/shadow-' + randomUUID();
        const { rows } = await db.query<Omit<Team, 'ownerId'>>(
          `WITH event AS (
             INSERT INTO events (title, official_url, normalized_url, format, min_team_size,
                                 max_team_size, status, start_date, end_date)
             VALUES ($1, $2, $2, 'Hybrid', 1, 4, 'Published', now(), now() + interval '1 year')
             RETURNING id
           ), team AS (
             INSERT INTO teams (event_id, owner_participant_id, name, pitch, goal, commitment_hours)
             SELECT id, $3, $1, 'Open team', 'Learning', 10 FROM event
             RETURNING id, event_id
           ), owner_membership AS (
             INSERT INTO team_memberships (team_id, event_id, participant_id, role)
             SELECT id, event_id, $3, 'Owner' FROM team
           )
           INSERT INTO team_vacancies (team_id, role)
           SELECT id, 'Frontend' FROM team
           RETURNING team_id AS "teamId", id AS "vacancyId", (SELECT id FROM event) AS "eventId"`,
          [label, url, ownerId]
        );
        teams.push({ ...rows[0], ownerId });
      }
      return teams;
    }

    async function submit(client: Client, applicant: string, team: Team) {
      const result = await client.query<{ result: Submission }>(
        'SELECT submit_team_application($1, $2, $3) AS result',
        [applicant, team.teamId, team.vacancyId]
      );
      return result.rows[0].result;
    }

    async function savedApplications(applicant: string) {
      const { rows } = await db.query<{ team_id: string; status: string }>(
        `SELECT team_id, status FROM team_requests
         WHERE participant_id = $1 AND request_type = 'Application'`,
        [applicant]
      );
      return rows;
    }

    async function submissionNotices(teams: Team[]) {
      const { rows } = await db.query<{ team_id: string; participant_id: string }>(
        `SELECT team_id, participant_id FROM participant_notifications
         WHERE team_id = ANY($1::uuid[]) AND type = 'team_application_submitted'`,
        [teams.map(team => team.teamId)]
      );
      return rows;
    }

    it('serializes competing submissions to distinct teams and persists one application and owner alert', async () => {
      const applicant = await createParticipant('Contending applicant');
      const teams = await createTeams(MAX_PENDING_APPLICATIONS + 1);
      const [first, second, winner, rejected] = teams;
      expect(new Set(teams.map(team => team.eventId)).size).toBe(teams.length);
      await submit(db, applicant, first);
      await submit(db, applicant, second);
      expect(await savedApplications(applicant)).toHaveLength(2);
      expect(await submissionNotices(teams)).toHaveLength(2);

      const winningSession = await connect(database);
      const competingSession = await connect(database);
      const winnerPid = (await winningSession.query<{ pid: number }>('SELECT pg_backend_pid() AS pid')).rows[0].pid;
      const competitorPid = (await competingSession.query<{ pid: number }>('SELECT pg_backend_pid() AS pid')).rows[0].pid;
      expect(competitorPid).not.toBe(winnerPid);

      let committed = false;
      let competingOutcome: Promise<PromiseSettledResult<Submission>[]> | undefined;
      await winningSession.query('BEGIN ISOLATION LEVEL READ COMMITTED');
      try {
        expect(await submit(winningSession, applicant, winner)).toMatchObject({
          application: { status: 'Pending', team_id: winner.teamId },
          pendingCount: MAX_PENDING_APPLICATIONS,
          pendingCountForEvent: 1,
        });
        // The first submission holds its locks while PostgreSQL receives the second.
        competingOutcome = Promise.allSettled([submit(competingSession, applicant, rejected)]);
        await expect.poll(async () => {
          const { rows } = await db.query<{ blockers: number[] }>(
            'SELECT pg_blocking_pids($1) AS blockers', [competitorPid]
          );
          return rows[0].blockers;
        }, { timeout: 4_000 }).toContain(winnerPid);
        expect(await savedApplications(applicant)).toHaveLength(2);
        await winningSession.query('COMMIT');
        committed = true;
      } finally {
        // Release the waiter if coordination or a pre-commit assertion failed.
        if (!committed) await winningSession.query('ROLLBACK');
        await competingOutcome;
      }

      const [outcome] = await competingOutcome;
      if (outcome.status === 'fulfilled') {
        throw new Error('The second submission succeeded when the quota was full.');
      }
      expect(outcome.reason).toMatchObject({ code: 'P0001', message: 'APPLICATION_PENDING_LIMIT' });
      expect(JSON.parse(outcome.reason.detail)).toEqual({
        limit: MAX_PENDING_APPLICATIONS,
        pendingCount: MAX_PENDING_APPLICATIONS,
        eventId: rejected.eventId,
      });

      const accepted = [first, second, winner];
      const applications = await savedApplications(applicant);
      expect(applications).toHaveLength(MAX_PENDING_APPLICATIONS);
      expect(applications).toEqual(expect.arrayContaining(
        accepted.map(team => ({ team_id: team.teamId, status: 'Pending' }))
      ));
      const notices = await submissionNotices(teams);
      expect(notices).toHaveLength(MAX_PENDING_APPLICATIONS);
      expect(notices).toEqual(expect.arrayContaining(
        accepted.map(team => ({ team_id: team.teamId, participant_id: team.ownerId }))
      ));
    }, 20_000);

    it('leaves quota intact after failed submissions and restores capacity after withdrawal', async () => {
      const applicant = await createParticipant('Withdrawing applicant');
      const [first, second, third, next, closed] = await createTeams(5);
      await db.query("UPDATE team_vacancies SET status = 'Removed', removed_at = now() WHERE id = $1", [closed.vacancyId]);
      const original = await submit(db, applicant, first);
      const before = await savedApplications(applicant);
      expect(before).toEqual([{ team_id: first.teamId, status: 'Pending' }]);

      await expect(submit(db, applicant, first)).rejects.toThrow('DUPLICATE_PENDING_APPLICATION');
      await expect(submit(db, applicant, closed)).rejects.toThrow('VACANCY_NOT_OPEN');
      expect(await savedApplications(applicant)).toEqual(before);
      expect(await submissionNotices([first, closed])).toEqual([
        { team_id: first.teamId, participant_id: first.ownerId },
      ]);
      expect(await submit(db, applicant, second)).toMatchObject({ pendingCount: 2 });
      expect(await submit(db, applicant, third)).toMatchObject({ pendingCount: MAX_PENDING_APPLICATIONS });
      await expect(submit(db, applicant, next)).rejects.toThrow('APPLICATION_PENDING_LIMIT');

      const withdrawn = await db.query<{ result: { application: { status: string } } }>(
        'SELECT withdraw_team_application($1, $2) AS result', [applicant, original.application.id]
      );
      expect(withdrawn.rows[0].result.application.status).toBe('Withdrawn');
      expect((await savedApplications(applicant)).filter(row => row.status === 'Pending')).toHaveLength(2);
      expect(await submit(db, applicant, next)).toMatchObject({ pendingCount: MAX_PENDING_APPLICATIONS });
      const applications = await savedApplications(applicant);
      expect(applications).toHaveLength(MAX_PENDING_APPLICATIONS + 1);
      expect(applications.filter(row => row.status === 'Pending')).toHaveLength(MAX_PENDING_APPLICATIONS);
      expect(applications).toContainEqual({ team_id: next.teamId, status: 'Pending' });
    });
  }
);
