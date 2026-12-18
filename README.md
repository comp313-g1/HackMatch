# HackMatch

HackMatch is a responsive web application for forming teams, finding teammates and coordinating work. Participants browse open vacancies, publish team listings, exchange applications and invitations, and confirm rosters. Team Leads can review explainable candidate recommendations. The application also supports participant profiles, chat and administrator tools.

Team formation is platform-wide. The interface does not require hackathon selection. Internal shadow events remain in PostgreSQL to support legacy database relationships.

## Roles

- **Visitor:** Browse anonymized open-team previews, create an account or sign in.
- **Participant (`PART`):** Manage a profile, look for teammates and use authenticated recruitment and collaboration features after email verification and mandatory login OTP.
- **Team Lead:** A Participant who owns a team and manages its recruitment, vacancies and roster.
- **Platform Administrator (`ADMIN`):** Manage moderation, accounts and audit records through privileged tools.

## Documentation

| Topic | Start here |
| --- | --- |
| Release scope, evidence and known limits | [Release 2.1 notes](docs/releases/release-2.1.md) |
| Submitted plans and actual dates | [Release and iteration history](docs/releases/iteration-history.md) |
| Application workflows | [User manual](docs/manuals/user_manual.md) |
| Architecture, database, setup and verification | [Admin technical manual](docs/manuals/admin_technical_manual.md) |
| UML, ERD and editable sources | [Engineering diagrams](docs/diagrams/README.md) |
| Product behavior and acceptance criteria | [User stories](docs/02_user_stories/user_stories.md) and [requirements](docs/04_requirements/functional_nonfunctional_requirements.md) |
| Original scope and planning references | [Proposal](docs/00_starter_pack/HackMatch_Project_Proposal.md), [roles](docs/01_roles_and_personas/roles_and_personas.md) and [MVP definition](docs/03_mvp/mvp_definition.md) |

## Release status

Release 1.1 covers the documented Iterations 1 and 2. Release 2.1 is tracked under [US-036](docs/02_user_stories/user_stories.md#us-036). The release notes pin the submitted Sprint 2 archive and the verified comparison build. Final deployment verification takes place after integration into `main`.

## Team

- Po-Kai Chao
- Joel Israel Alon Gonzalez
- Sahil Gupta
- Edgar Soto Hernandez
- Mohmedjuber Jangda
- Wei Tong

---

## Local Development & Getting Started

### 1. Prerequisites
- **Node.js:** `22.x LTS` (pin via `.nvmrc`)
- **npm:** `10.x` or higher

### 2. Initial Setup
The client and server are independent npm projects, each with its own `package-lock.json` and `node_modules`. The root holds Git hooks and scripts for both apps and demo tooling.

```bash
# Clone the repository
git clone https://github.com/comp313-g1/HackMatch.git
cd HackMatch

# Install root tooling, then client/node_modules and server/node_modules
npm ci
```

To add a dependency, install it inside the app that uses it so its own lockfile is updated:
```bash
npm install <package> --prefix client      # or: cd client && npm install <package>
npm install -D <package> --prefix server   # dev dependency for the server
```

### 3. Environment Configuration
Copy the template files to create local `.env` files:
```bash
# Server configuration (Express API)
cp server/.env.example server/.env

# Client configuration (React + Vite)
cp client/.env.example client/.env
```
> Use dedicated development services. Keep privileged Firebase, Supabase and email credentials in `server/.env`. See [local Supabase and service setup](docs/manuals/admin_technical_manual.md#6-local-development-setup).

### 4. Running the Application
Start both the client and server concurrently in development mode:
```bash
# Run both client and server dev servers
npm run dev

# Or run separately:
npm run dev --prefix client   # Runs Vite on http://localhost:5173
npm run dev --prefix server   # Runs Express API on http://localhost:3001
```

### 5. Running Quality Checks & Tests
```bash
# Run ESLint in the client, server and demo tooling
npm run lint

# Run TypeScript typechecks in client and server
npm run typecheck

# Run default test suites; service-backed integration tests are opt-in
npm run test

# Run tests with coverage reporting
npm run test:coverage

# Build client and server bundles
npm run build
```

