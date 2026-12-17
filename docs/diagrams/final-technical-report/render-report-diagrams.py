"""Render the nine original HackMatch Final Technical Report diagrams.

Requires Pillow and Arial. Run with a new output directory to preserve the
submitted PNGs. Drawing definitions below are from the report renderer.
"""

import argparse
import math
import os
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("output_dir", type=Path, help="New directory for the PNGs")
parser.add_argument(
    "--font-dir",
    type=Path,
    default=Path(os.environ.get("WINDIR", "C:/Windows")) / "Fonts",
    help="Directory containing arial.ttf and arialbd.ttf",
)
args = parser.parse_args()
for font_name in ("arial.ttf", "arialbd.ttf"):
    if not (args.font_dir / font_name).is_file():
        parser.error(f"{font_name} is missing from {args.font_dir}")
ART = args.output_dir
ART.mkdir(parents=True, exist_ok=False)

W=1560
colors={'blue':('#e8f1fa','#3f6492'),'purple':('#f1eafa','#745597'),'green':('#e9f4ec','#497b5a'),'grey':('#f0f2f6','#596977'),'rose':('#faeced','#9b5260')}
def font(size,bold=False):
    return ImageFont.truetype(str(args.font_dir / ('arialbd.ttf' if bold else 'arial.ttf')),size)
def start(height=760):
    global im,d
    im=Image.new('RGB',(W,height),'white')
    d=ImageDraw.Draw(im)
def line(points,label=None,pos=None,style='assoc'):
    ink='#314354'
    if style=='dep':
        for a,b in zip(points,points[1:]):
            length=math.dist(a,b)
            if not length: continue
            for s in range(0,int(length),17):
                r=min(s+9,length)/length
                q=s/length
                d.line([(a[0]+q*(b[0]-a[0]),a[1]+q*(b[1]-a[1])),(a[0]+r*(b[0]-a[0]),a[1]+r*(b[1]-a[1]))],fill=ink,width=4)
    else:
        d.line(points,fill=ink,width=4,joint='curve')
    if style in ('dep','flow'):
        a,b=points[-2:]
        t=math.atan2(b[1]-a[1],b[0]-a[0])
        d.line([(b[0]-16*math.cos(t-.5),b[1]-16*math.sin(t-.5)),b,(b[0]-16*math.cos(t+.5),b[1]-16*math.sin(t+.5))],fill=ink,width=4)
    if label:
        x,y=pos
        box=d.textbbox((x,y),label,font=font(26),anchor='mm')
        d.rectangle((box[0]-5,box[1]-3,box[2]+5,box[3]+3),fill='white')
        d.text((x,y),label,font=font(26),fill=ink,anchor='mm')
def box(x,y,w,h,title,rows=(),color='blue',kind=None):
    fill,border=colors[color]
    if kind=='package':
        d.rectangle((x,y-30,x+115,y),fill=fill,outline=border,width=4)
    if kind=='node':
        d.polygon([(x,y),(x+20,y-15),(x+w+20,y-15),(x+w+20,y+h-15),(x+w,y+h),(x+w,y)],fill=fill,outline=border,width=4)
    d.rectangle((x,y,x+w,y+h),fill='white',outline=border,width=4)
    d.rectangle((x+2,y+2,x+w-2,y+50),fill=fill)
    d.line((x,y+50,x+w,y+50),fill=border,width=3)
    for size in range(29,16,-1):
        f=font(size,True)
        if d.textlength(title,font=f)<=w-28:
            break
    d.text((x+14,y+25),title,font=f,fill='#142739',anchor='lm')
    if kind=='object':
        d.line((x+14,y+39,x+14+d.textlength(title,font=f),y+39),fill='#142739',width=2)
    for i,v in enumerate(rows):
        f=font(26)
        if d.textlength(v,font=f)>w-26: f=font(23)
        if d.textlength(v,font=f)>w-26: raise ValueError((title,v,w))
        d.text((x+14,y+70+i*32),v,font=f,fill='#263847',anchor='lm')
def save(name):
    im.save(ART/(name+'.png'),dpi=(250,250),optimize=True)
start(735)
line([(440,122),(560,122)],'1 / 0..1',(500,103))
line([(440,192),(495,192),(495,385),(560,385)],'1 / 0..*',(489,270))
line([(960,385),(1060,385)],'1 / 0..*',(1011,364))
line([(960,441),(990,441),(990,580),(1060,580)],'1 / 0..*',(1000,510))
line([(1280,455),(1280,545)],'0..1 / 0..*',(1383,498))
line([(765,520),(765,451)],None,None,'dep')
box(35,75,405,143,'«interface» Participant',['id, firebase_uid, role','is_verified, is_suspended'])
box(560,75,400,143,'«interface» ParticipantProfile',['participant_id, primary_role','institution, handle'])
box(560,328,400,125,'«interface» Team',['owner_participant_id, event_id','recruitment_status, locked_at'],'purple')
box(1060,75,465,150,'«interface» TeamMembership',['team_id, participant_id, event_id','role, status, joined_at'],'purple')
line([(960,350),(1013,350),(1013,172),(1060,172)],'1 / 0..*',(1010,276))
box(1060,350,465,105,'«interface» TeamVacancy',['team_id, role, skills[], status'],'purple')
box(1060,545,465,147,'«interface» TeamRequest',['team_id, participant_id, vacancy_id?','request_type, status, expires_at?'],'purple')
box(560,520,400,149,'«module» teamCreation',['createTeam(…)','uses ITeamsRepository'],'green')
box(35,385,405,145,'«interface» ITeamsRepository',['createShadowEvent(…)','createTeamWithOwner(…)'],'green')
line([(560,586),(491,586),(491,464),(440,464)],None,None,'dep')
save('04a-Class-recruitment')
start(730)
line([(490,153),(561,153)],'uses',(528,128),'dep')
line([(490,358),(562,358)],'uses',(525,333),'dep')
line([(490,580),(562,580)],'uses',(528,553),'dep')
box(32,75,458,168,'«module» verifyMfaOtp',['verifyMfaOtpForParticipant(…)','email challenge and attempt policy'],'blue')
box(562,75,443,168,'«interface» IMfaRepository',['MFA challenge/attempt persistence','Separate authenticator management'],'blue')
box(1080,154,447,165,'«interface» StoredAuthenticatorEnrollment',['participant_id, status','pending_expires_at'],'blue')
box(32,280,458,165,'«interface» IChatRepository',['findChannelById(…)','createMessage(…)'],'purple')
box(562,280,471,165,'«interface» ChatMessage',['channel_id, author_id, body','created_at'],'purple')
box(1080,337,447,156,'«interface» DirectMessage',['thread_id, author_id, body','Separate DM repository contract'],'purple')
box(32,502,458,175,'«interface» IModerationRepository',['Moderation case and actions access','Separate audit query repository'],'rose')
box(562,502,471,175,'«interface» ModerationCase',['Target type and identifier','Status and resolution metadata'],'rose')
box(1080,519,447,160,'NotificationHub',['In-process notification stream','Participant-scoped delivery'],'green')
save('04b-Class-identity-chat-trust')
start(790)
line([(465,135),(580,135)],'owns',(516,108))
line([(465,173),(510,173),(510,372),(580,372)],'participant',(505,261))
line([(785,205),(785,314)],'team',(833,254))
line([(1000,156),(1070,156)],'team',(1037,125))
line([(1280,234),(1280,308)],'vacancy',(1360,273))
line([(1280,456),(1280,543)],'participant',(1370,506))
line([(785,452),(785,546)],'team',(829,505))
line([(580,610),(465,610)],'participant',(520,579))
box(35,78,430,143,'maya : Participant',['role = PART','is_verified = true'])
box(580,78,420,127,'pixel : Team',['name = Pixel Relay','recruitment_status = Open'],'purple','object')
box(1070,78,455,156,'frontend : TeamVacancy',['team_id = pixel; role = Frontend','status = Open; skills = [React]'],'purple','object')
box(580,314,420,138,'owner : TeamMembership',['participant_id = maya','role = Owner; status = Confirmed'],'purple','object')
box(1070,308,455,148,'pending : TeamRequest',['team_id = pixel; vacancy_id = frontend','request_type = Application','status = Pending'],'purple','object')
box(35,546,430,138,'ravi : Participant',['role = PART; is_verified = true'],'blue','object')
box(580,546,420,138,'member : TeamMembership',['participant_id = ravi','role = Member; status = Confirmed'],'purple','object')
box(1070,543,455,148,'eli : Participant',['role = PART; is_verified = true','Applicant; no confirmed membership'],'blue','object')
d.line((49,117,49+d.textlength('maya : Participant',font=font(29,True)),117),fill='#142739',width=2)
d.text((35,740),'Illustrative snapshot. Names and symbolic IDs represent valid example rows. The internal event FK is omitted.',font=font(25),fill='#364a5d')
save('05-Object-recruitment')
start(760)
line([(382,135),(522,135)],'API / SSE',(452,105),'flow')
line([(382,190),(430,190),(430,412),(382,412)],'Identity SDK',(289,294),'flow')
line([(707,209),(707,276)],None,None,'dep')
line([(707,393),(707,468)],None,None,'dep')
line([(522,323),(475,323),(475,452),(382,452)],'token checks',(431,371),'dep')
line([(915,536),(1005,536),(1005,108),(1123,108)],'SQL / RPC',(1005,196),'dep')
line([(1005,340),(1123,340)],'Storage API',(1037,245),'dep')
line([(915,332),(962,332),(962,620),(1123,620)],'OTP message',(1030,597),'dep')
box(26,80,356,134,'«component» React SPA',['Vite, React, authFetch','Notifications and typing UI'])
box(26,374,356,144,'«external» Firebase Auth',['Browser identity SDK','Firebase Admin verification'],'blue')
box(522,80,393,129,'«component» Express API',['app.ts and routes','HTTP endpoints and SSE'],'purple')
box(522,276,393,117,'«component» API logic',['Middleware, controllers, services','OTP, recruitment and chat rules'],'purple')
box(522,468,393,137,'«component» Data access',['server/src/db repositories','Availability repository module'],'green')
box(1123,55,410,123,'Supabase PostgreSQL',['Data API and database functions'],'green')
box(1123,278,410,130,'Supabase Storage',['Private chat-attachments bucket','Non-production attachment path'],'green')
box(1123,555,410,130,'Email transport',['Brevo HTTPS; configured SMTP','Development fallback conditional'],'grey')
d.text((26,710),'Dashed arrows show dependencies. HTTP/SSE arrows show the application interface.',font=font(25),fill='#364a5d')
save('06-Component-system')
start(740)
line([(415,133),(583,133)],'HTTPS',(498,107),'flow')
line([(996,133),(1122,133)],'HTTPS',(1059,107),'flow')
line([(232,215),(232,388)],'HTTPS identity',(230,306),'flow')
line([(1122,197),(1050,197),(1050,429),(875,429)],'HTTPS Data API',(1036,359),'flow')
line([(1326,218),(1326,375)],'HTTPS OTP',(1320,297),'flow')
line([(1122,170),(1022,170),(1022,301),(410,301),(410,420)],'Firebase Admin',(691,275),'flow')
line([(1428,218),(1525,218),(1525,634),(1398,634)],'HTTPS',(1460,603),'flow')
box(25,70,390,145,'«device» User browser',['«artifact» React SPA bundle','Communicates with Firebase SDK'],'blue','node')
box(583,70,413,145,'«node» Vercel',['«artifact» client/dist','HTTPS /api rewrite to Render'],'purple','node')
box(1122,70,409,148,'«node» Render',['«artifact» server/dist/server.js','Node.js + Express REST/SSE'],'purple','node')
box(25,388,385,133,'«node» Firebase Auth',['Identity and provider sign-in'],'blue','node')
box(488,383,387,130,'«node» Supabase',['PostgreSQL via service-role API'],'green','node')
box(1122,375,409,145,'«node» Email service',['Brevo HTTPS on port 443','SMTP only when configured'],'grey','node')
box(657,569,741,113,'«node» Supabase Storage (conditional)',['Private bucket path is blocked for production attachments.'],'green','node')
d.text((25,693),'Public browser → managed hosts → server credentials → managed data and mail services.',font=font(25),fill='#364a5d')
save('07-Deployment-topology')
start(730)
line([(475,125),(554,125)],None,None,'dep')
line([(475,160),(514,160),(514,472),(554,472)],None,None,'dep')
line([(475,183),(497,183),(497,621),(554,621)],None,None,'dep')
line([(1000,139),(1100,139)],'imports',(1049,111),'dep')
line([(1000,470),(1100,470)],'imports',(1049,442),'dep')
line([(1218,526),(1218,573)],None,None,'dep')
line([(1372,625),(1451,625),(1451,408),(1386,408)],None,None,'dep')
line([(554,595),(531,595),(531,521),(554,521)],None,None,'dep')
box(25,68,450,147,'hackmatch-monorepo',['Root npm scripts + tsconfig.base.json','Orchestrates the app packages'],'grey','package')
box(554,68,446,135,'client/',['Vite and React application','src/App.tsx and components/'],'blue','package')
box(1100,68,410,135,'client/src/config/',['Firebase client settings','authFetch for runtime API calls'],'blue','package')
box(554,413,446,121,'server/',['Express package; src/app.ts','Routes and middleware'],'purple','package')
box(1100,413,405,113,'server/src/services/',['Business rules and coordination'],'purple','package')
box(1100,573,272,108,'server/src/db/',['Types and repositories'],'green','package')
box(1073,305,313,103,'Supabase client',['db/client.ts; Data API'],'green','package')
box(554,574,446,116,'db-seed/',['TypeScript development tooling','Executed by server npm scripts'],'grey','package')
d.text((554,272),'client/ calls server/ over HTTP. No shared workspace package.',font=font(27),fill='#364a5d')
save('08-Package-monorepo')
start(735)
line([(445,132),(560,132)],'1 / 0..*',(500,107))
line([(445,226),(491,226),(491,497),(573,497)],'1 / 0..*',(490,354))
line([(970,170),(1048,170),(1048,99),(1090,99)],'1 / 0..*',(1047,71))
line([(970,211),(1016,211),(1016,345),(1090,345)],'1 / 0..*',(1021,282))
line([(970,233),(978,233),(978,545),(1090,545)],'1 / 0..*',(1008,497))
line([(1310,409),(1310,491)],'0..1 / 0..*',(1413,450))
line([(445,500),(573,500)],'1 / 0..*',(509,471))
box(35,76,410,174,'events',['PK id','Shadow rows retain bounds/lifecycle','One platform availability pool'],'grey')
box(560,76,410,169,'teams',['PK id; FK event_id, owner ID','UQ (id, event_id)','Status and lock timestamp'],'purple')
box(1090,45,435,141,'team_memberships',['PK id; FK participant_id','FK (team_id, event_id) → teams'],'purple')
box(1090,300,435,109,'team_vacancies',['PK id; FK team_id; skills[]'],'purple')
box(1090,491,435,161,'team_requests',['PK id; FK team_id, event_id, PART','Nullable FK vacancy_id','Typed status and pending indexes'],'purple')
box(35,429,410,130,'participants',['PK id; UQ firebase_uid'],'blue')
box(573,429,367,145,'event_availability',['PK/FK participant_id + event_id','is_looking and preferences'],'green')
d.text((35,664),'FK lines show cardinality. Participant FKs on requests, teams and memberships are listed inside boxes.',font=font(24),fill='#364a5d')
save('14a-ERD-recruitment-compatibility')

start(800)
d.rectangle((315,47,1245,730),outline='#3f6492',width=4)
d.text((337,65),'HackMatch',font=font(32,True),fill='#142739')
def actor(x,y,label):
    ink='#2c4a66'
    d.ellipse((x-16,y,x+16,y+32),outline=ink,width=4)
    d.line((x,y+32,x,y+81),fill=ink,width=4)
    d.line((x-28,y+49,x+28,y+49),fill=ink,width=4)
    d.line((x-22,y+107,x,y+81,x+22,y+107),fill=ink,width=4)
    d.text((x,y+129),label,font=font(27,True),anchor='mm',fill=ink)
def use(x,y,title,color='blue'):
    fill,border=colors[color]
    d.ellipse((x-193,y-36,x+193,y+36),fill=fill,outline=border,width=4)
    d.text((x,y),title,font=font(28),anchor='mm',fill='#142739')
actor(123,125,'Visitor')
actor(123,415,'Participant')
actor(1432,197,'Team Lead')
actor(1432,526,'Administrator')
line([(151,174),(390,155)])
line([(151,174),(390,245)])
line([(151,464),(390,335)])
line([(151,464),(390,425)])
line([(151,464),(390,515)])
line([(151,464),(390,605)])
line([(1404,246),(1160,170)])
line([(1404,246),(1160,260)])
line([(1404,246),(1160,350)])
line([(1404,575),(1160,480)])
line([(1404,575),(1160,570)])
line([(1404,575),(1160,660)])
use(583,155,'Register and verify')
use(583,245,'Browse open teams')
use(583,335,'Manage profile and LFT')
use(583,425,'Apply or respond')
use(583,515,'Use permitted chat')
use(583,605,'Report eligible content')
use(967,170,'Manage team and vacancies','purple')
use(967,260,'Review or issue requests','purple')
use(967,350,'Confirm and lock roster','purple')
use(967,480,'Review moderation cases','rose')
use(967,570,'Enforce account policy','rose')
use(967,660,'Review audit history','rose')
d.text((315,765),'Team Lead is a contextual role held by the Participant who owns the target team.',font=font(25),fill='#364a5d')
save('01a-Use-case-overview')

start(585)
line([(650,154),(860,154)],'returns',(755,125),'dep')
line([(650,329),(860,329)],'stores',(755,301),'dep')
line([(650,498),(860,498)],'returns',(755,468),'dep')
box(55,93,595,120,'«interface» IChatReactionRepository',['setReaction(input), summarize(input)'],'purple')
box(860,93,642,120,'«interface» StoredReactionSummaryRow',['message_id, reaction, reaction_count, reacted_by_me'],'purple')
box(55,269,595,137,'«object» chatAttachmentRepository',['type ChatAttachmentRepository','= typeof chatAttachmentRepository'],'green')
box(860,269,642,120,'«interface» StoredAttachment',['uploader_id, conversation_id, message_id, scan_status'],'green')
box(55,439,595,132,'«interface» IDirectMessageRepository',['findOrCreateThread(low, high)','listMessagesByThread(…)'],'blue')
box(860,439,642,120,'«interface» DirectMessageThread',['participant_low_id, participant_high_id, last_message_at'],'blue')
save('A8-Class-rich-chat')
