import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from './lib/api';
import { Activity, ArrowLeft, ArrowRight, Award, BarChart3, CalendarDays, Check, ChevronRight, Copy, Crown, Download, Gamepad2, History, Plus, RefreshCw, ShieldCheck, Swords, Trophy, Users, X } from 'lucide-react';

type Game = 'Free Fire India' | 'Free Fire MAX';
type MatchSlot = { id:string; match:number; group:string; startsAt:string; label:string; status:'Scheduled'|'Delayed'|'Cancelled'|'Completed'; delayReason?:string; updatedAt?:string };
type RoomAccess = {roomId:string;roomPassword:string;schedule:MatchSlot[]};
type EventItem = { id: string; scoringMode?:'ffws'|'custom'; eliminationPointsPerKill?:number; placementPoints?:number[]; format?:'Solo'|'Squad'; completedAt?:string; roomPublished?: boolean; roomReleaseMinutes?: number; groupRooms?:Record<string,{roomId:string;roomPassword:string}>; name: string; game: Game; type: 'Tournament' | 'Scrim'; mode: string; matches: number; status: string; stage: string; createdAt: string; groups?: number; teamLimit?: number; registrationOpensAt?: string; registrationClosesAt?: string; autoScheduleStartAt?:string; matchIntervalMinutes?:number; matchSchedule?: MatchSlot[]; roomId?: string; roomPassword?: string };
type Player = { name: string; uid: string };
type Squad = {id:string;name:string;roster:Player[];createdAt:string;role?:string;inviteCode?:string;logo?:string};
type Team = { id: string; squadId?:string; eventId: string; name: string; captain: string; roster: Player[]; slot: number; group?: string; createdAt?:string; results: { placement: number; kills: number; confirmed: boolean }[]; accessToken?: string };
type TeamHistory = { id:string; teamId:string; teamName:string; captain:string; eventId:string; eventName:string; game:string; type:string; group?:string; slot:number; teamCreatedAt?:string; completedAt:string; results:{placement:number;kills:number;confirmed:boolean}[]; kills:number; booyahs:number; totalPoints:number };
const points = [12,9,8,7,6,5,4,3,2,1,0,0];
const score = (r: {placement:number;kills:number}, eliminationPoints=1, placementTable=points) => (placementTable[r.placement-1] ?? 0) + Math.max(0,r.kills || 0) * Math.max(0,eliminationPoints);
const token = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2,'0')).join('');
const saved = (key:string) => { try { return JSON.parse(localStorage.getItem(key) || '{}'); } catch { return {}; } };
const toLocalInput = (value?:string) => { if (!value) return ''; const d=new Date(value); if(Number.isNaN(d.getTime())) return ''; const pad=(n:number)=>String(n).padStart(2,'0'); return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const localToIso = (value:string) => value ? new Date(value).toISOString() : '';

export default function App() {
  const [events,setEvents] = useState<EventItem[]>([]);
  const [teams,setTeams] = useState<Team[]>([]);
  const [squads,setSquads] = useState<Squad[]>([]);
  const [squadTokens,setSquadTokens] = useState<Record<string,string>>(() => saved('ca-squad-access'));
  const [squadCodes,setSquadCodes] = useState<Record<string,string>>(() => saved('ca-squad-codes'));
  const [showCreateSquad,setShowCreateSquad] = useState(false);
  const [squadName,setSquadName] = useState('');
  const [squadGameUid,setSquadGameUid] = useState('');
  const [joinGameUid,setJoinGameUid] = useState('');
  const [squadLogo,setSquadLogo] = useState('');
  const [squadRoster,setSquadRoster] = useState('');
   const [joinSquadCode,setJoinSquadCode] = useState('');
  const [createdTeamCode,setCreatedTeamCode] = useState('');
  const [showTeamCode,setShowTeamCode] = useState(false);
  const [registrationCode,setRegistrationCode] = useState('');
  const [registrationSquadId,setRegistrationSquadId] = useState('');
  const [captainUid,setCaptainUid] = useState('');
  const [teamHistory,setTeamHistory] = useState<TeamHistory[]>([]);
  const [eventReports,setEventReports] = useState<any[]>([]);
  const [activeId,setActiveId] = useState('');
  const [selectedSquadId,setSelectedSquadId] = useState('');
  const [teamView,setTeamView] = useState<'overview'|'teams'|'latest'>('overview');
  const [teamDetailSquadId,setTeamDetailSquadId] = useState('');
  const refreshSequence = useRef(0);
  const [tab,setTab] = useState('Discover');
  const [loading,setLoading] = useState(true);
  const [notice,setNotice] = useState('');
  const [search,setSearch] = useState('');
  const [showCreate,setShowCreate] = useState(false);
  const [showJoin,setShowJoin] = useState(false);
  const [name,setName] = useState('');
  const [game,setGame] = useState<Game>('Free Fire MAX');
  const [type,setType] = useState<'Tournament'|'Scrim'>('Scrim');
  const [format,setFormat] = useState<'Solo'|'Squad'>('Squad');
  const [scoringMode,setScoringMode] = useState<'ffws'|'custom'>('ffws');
  const [customEliminationPoints,setCustomEliminationPoints] = useState(1);
  const [lobbySquadDraft,setLobbySquadDraft] = useState<Record<string,number>>({});
  const [playerKillDraft,setPlayerKillDraft] = useState<Record<string,number>>({});
  const [showAccount,setShowAccount] = useState(false);
  const [accountMode,setAccountMode] = useState<'login'|'register'>('register');
  const [accountUsername,setAccountUsername] = useState('');
  const [accountDisplayName,setAccountDisplayName] = useState('');
  const [accountPassword,setAccountPassword] = useState('');
  const [accountUid,setAccountUid] = useState('');
  const [playerToken,setPlayerToken] = useState(()=>localStorage.getItem('ca-player-token')||'');
  const [playerProfile,setPlayerProfile] = useState<{id:string;username:string;displayName:string;uid:string;caid:string}|null>(null);
  const [captainCaid,setCaptainCaid] = useState('');
  const [mode,setMode] = useState('Battle Royale');
  const [matches,setMatches] = useState(6);
  const [groups,setGroups] = useState(4);
  const [teamLimit,setTeamLimit] = useState(0);
  const [registrationOpensAt,setRegistrationOpensAt] = useState('');
  const [registrationClosesAt,setRegistrationClosesAt] = useState('');
  const [scheduleMatch,setScheduleMatch] = useState(1);
  const [scheduleGroup,setScheduleGroup] = useState('All groups');
  const [scheduleAt,setScheduleAt] = useState('');
  const [scheduleLabel,setScheduleLabel] = useState('');
  const [manageGroups,setManageGroups] = useState(4);
  const [manageTeamLimit,setManageTeamLimit] = useState(0);
  const [autoScheduleStartAt,setAutoScheduleStartAt] = useState('');
  const [matchIntervalMinutes,setMatchIntervalMinutes] = useState(30);
  const [selectedScheduleId,setSelectedScheduleId] = useState('');
  const [rescheduleAt,setRescheduleAt] = useState('');
  const [installPrompt,setInstallPrompt] = useState<any>(null);
  const [teamName,setTeamName] = useState('');
  const [teamCreateEventId,setTeamCreateEventId] = useState('');
  const [roster,setRoster] = useState('');
  const [organizerTokens,setOrganizerTokens] = useState<Record<string,string>>(() => saved('ca-organizer-links'));
  const [teamTokens,setTeamTokens] = useState<Record<string,string>>(() => saved('ca-team-access'));
  const [room,setRoom] = useState<RoomAccess|null>(null);
  const [groupRoomDraft,setGroupRoomDraft] = useState<Record<string,{roomId:string;roomPassword:string}>>({});
  const [teamPortalEvent,setTeamPortalEvent] = useState('');
  const [roomId,setRoomId] = useState('');
  const [roomPassword,setRoomPassword] = useState('');
  const [slotDraft,setSlotDraft] = useState<Record<string,number>>({});
  const [resultDraft,setResultDraft] = useState<Record<string,{placement:number;kills:number}>>({});
  const [selectedMatch,setSelectedMatch] = useState(0);

  const accessParams = new URLSearchParams(location.hash.replace(/^#/, ''));
  const roleMode = accessParams.has('manage') ? 'manager' : accessParams.has('team') ? 'team' : accessParams.has('watch') ? 'watch' : 'public';
  const active = events.find(e => e.id === activeId);
  const activeTeams = teams.filter(t => t.eventId === active?.id);
  const refresh = async (selected?:string, linkedTeamId?:string) => {
    const requestId = ++refreshSequence.current;
    setLoading(true);
    try {
      const response = await api.get('/api/events',playerToken?{Authorization:'Bearer '+playerToken}:undefined);
      if (requestId !== refreshSequence.current) return;
      const list = (response.data.events || []) as EventItem[];
      const publicTeams = (response.data.teams || []) as Team[];
      const publicHistory = (response.data.history || []) as TeamHistory[];
      const linkedIds = new Set([...Object.keys(teamTokens),...(linkedTeamId?[linkedTeamId]:[])]);
      const linkedTeam = linkedTeamId ? publicTeams.find(team=>team.id===linkedTeamId) : undefined;
      const requestedId = selected !== undefined ? selected : (linkedTeam?.eventId || activeId);
      const id = list.some(item=>item.id===requestedId) ? requestedId : '';
      setTeamHistory(publicHistory);

      // Validate locally saved organizer links with the server. Stale links must
      // never make another user's event appear in the Manager workspace.
      let validOrganizerTokens = organizerTokens;
      if (tab==='Manage' || tab==='My events') {
        const checks = await Promise.all(Object.entries(organizerTokens).map(async ([eventId,key]) => {
          if (!list.some(item=>item.id===eventId)) return [eventId,false] as const;
          try { await api.post('/api/events/'+encodeURIComponent(eventId)+'/organizer-room',{organizerToken:key}); return [eventId,true] as const; }
          catch { return [eventId,false] as const; }
        }));
        if (requestId !== refreshSequence.current) return;
        validOrganizerTokens = Object.fromEntries(checks.filter(([,valid])=>valid).map(([eventId])=>[eventId,organizerTokens[eventId]]));
        if (Object.keys(validOrganizerTokens).length !== Object.keys(organizerTokens).length) setOrganizerTokens(validOrganizerTokens);
      }

      const ownedSquadIds = new Set(squads.map(squad=>squad.id));
      const relatedEventIds = publicTeams
        .filter(team=>linkedIds.has(team.id) || (team.squadId && ownedSquadIds.has(team.squadId)))
        .map(team=>team.eventId);
      const managerEventIds = (tab==='Manage' || tab==='My events') ? Object.keys(validOrganizerTokens) : [];
      const detailIds = Array.from(new Set([id,...relatedEventIds,...managerEventIds].filter(eventId=>list.some(item=>item.id===eventId))));
      const details = await Promise.all(detailIds.map(async eventId => {
        try {
          const detail = await api.get('/api/events/' + encodeURIComponent(eventId),playerToken?{Authorization:'Bearer '+playerToken}:undefined);
          return [eventId,detail.data] as const;
        } catch { return [eventId,null] as const; }
      }));
      if (requestId !== refreshSequence.current) return;
      const detailMap = new Map(details.filter((entry): entry is readonly [string, any] => !!entry[1]));
      const mergedTeams = new Map(publicTeams.map(team=>[team.id,team]));
      for (const [,detail] of detailMap) for (const team of (detail.teams||[])) mergedTeams.set(team.id,{...mergedTeams.get(team.id),...team});
      setTeams(Array.from(mergedTeams.values()));
      setEvents(list.map(item=>detailMap.get(item.id)?.event || item));
      setActiveId(id);
      if (id !== activeId) setRoom(null);
    } catch {
      if (requestId === refreshSequence.current) setNotice('Could not load events and team details. Please refresh in a moment.');
    } finally {
      if (requestId === refreshSequence.current) setLoading(false);
    }
  };
  const openManagerEvent = async (eventId:string) => {
    const key=organizerTokens[eventId];
    if(!key) return flash('Open the private organizer link for this event to manage it.');
    setActiveId(eventId);
    setSelectedMatch(0);
    setRoom(null);
    setTab('Manage');
    await refresh(eventId);
    try {
      const savedRoom=await api.post('/api/events/'+encodeURIComponent(eventId)+'/organizer-room',{organizerToken:key});
      setRoomId(savedRoom.data.roomId||'');
      setRoomPassword(savedRoom.data.roomPassword||'');
      setGroupRoomDraft(savedRoom.data.groupRooms||{});
    } catch {
      flash('Organizer access could not be verified for this event.');
      setRoomId('');
      setRoomPassword('');
      setGroupRoomDraft({});
    }
  };
  useEffect(() => {
    const params = new URLSearchParams(location.hash.replace(/^#/, ''));
    const organizerId = params.get('manage');
    const teamId = params.get('team');
    const watchId = params.get('watch');
    const accessKey = params.get('key');
    if (organizerId && accessKey) {
      setOrganizerTokens(current=>({...current,[organizerId]:accessKey}));
      setActiveId(organizerId);
      setTab('Manage');
      void (async()=>{
        await refresh(organizerId);
        try {
          const savedRoom=await api.post('/api/events/'+encodeURIComponent(organizerId)+'/organizer-room',{organizerToken:accessKey});
          setRoomId(savedRoom.data.roomId||'');
          setRoomPassword(savedRoom.data.roomPassword||'');
          setGroupRoomDraft(savedRoom.data.groupRooms||{});
        } catch {
          setRoomId('');
          setRoomPassword('');
        }
      })();
      return;
    }
    if (teamId && accessKey) {
      setTeamTokens(current=>({...current,[teamId]:accessKey}));
      setTab('Team');
      void refresh(undefined,teamId);
      return;
    }
    if (watchId) {
      setTab('Standings');
      void refresh(watchId);
      return;
    }
    void refresh();
  }, [playerToken]);
  useEffect(() => { localStorage.setItem('ca-organizer-links',JSON.stringify(organizerTokens)); },[organizerTokens]);
  useEffect(() => { localStorage.setItem('ca-team-access',JSON.stringify(teamTokens)); },[teamTokens]);
  useEffect(() => { localStorage.setItem('ca-squad-access',JSON.stringify(squadTokens)); },[squadTokens]);
  useEffect(() => { localStorage.setItem('ca-squad-codes',JSON.stringify(squadCodes)); },[squadCodes]);
  useEffect(() => {let cancelled=false;if(!playerToken){setPlayerProfile(null);return;}void api.get('/api/players/me',{Authorization:'Bearer '+playerToken}).then(r=>{if(!cancelled)setPlayerProfile(r.data.profile);}).catch(()=>{if(!cancelled){setPlayerToken('');localStorage.removeItem('ca-player-token');setPlayerProfile(null);}});return()=>{cancelled=true;};},[playerToken]);
  useEffect(() => {let cancelled=false;if(!playerToken){setSquads([]);setEventReports([]);return;}void api.get('/api/players/notifications',{Authorization:'Bearer '+playerToken}).then(r=>{if(!cancelled)setEventReports(r.data.notifications||[]);}).catch(()=>{});return()=>{cancelled=true;};},[playerToken]);
  useEffect(() => {let cancelled=false;if(!playerToken){setSquads([]);return;}void api.get('/api/players/teams',{Authorization:'Bearer '+playerToken}).then(r=>{if(!cancelled){setSquads(r.data.squads||[]);setSquadCodes((old:Record<string,string>)=>({...old,...Object.fromEntries((r.data.squads||[]).filter((s:Squad)=>s.inviteCode).map((s:Squad)=>[s.id,s.inviteCode]))}));}}).catch(()=>{if(!cancelled)setSquads([]);});return()=>{cancelled=true;};},[playerToken]);
  useEffect(() => { if(squads.length>0) void refresh(undefined); },[squads]);
  useEffect(() => { const timer=window.setInterval(()=>{ if(activeId && tab==='Standings') void refresh(activeId); },5000); return ()=>window.clearInterval(timer); },[activeId,tab]);
  useEffect(() => { if (!active) return; setScoringMode(active.scoringMode||'ffws'); setCustomEliminationPoints(active.eliminationPointsPerKill??1); setRegistrationOpensAt(toLocalInput(active.registrationOpensAt)); setRegistrationClosesAt(toLocalInput(active.registrationClosesAt)); setManageGroups(active.groups||1); setManageTeamLimit(active.teamLimit||0); setAutoScheduleStartAt(toLocalInput(active.autoScheduleStartAt)); setMatchIntervalMinutes(active.matchIntervalMinutes||(active.type==='Tournament'?5:2)); setSelectedScheduleId(active.matchSchedule?.[0]?.id||''); },[active?.id]);
  useEffect(() => {
    const onInstallPrompt = (event:Event) => { event.preventDefault(); setInstallPrompt(event as any); };
    const onInstalled = () => { setInstallPrompt(null); flash('ClutchArena is installed on your home screen.'); };
    window.addEventListener('beforeinstallprompt',onInstallPrompt);
    window.addEventListener('appinstalled',onInstalled);
    return () => { window.removeEventListener('beforeinstallprompt',onInstallPrompt); window.removeEventListener('appinstalled',onInstalled); };
  },[]);
  useEffect(() => {
    if (!showAccount && !showCreate && !showCreateSquad && !showTeamCode && !showJoin) return;
    const onKeyDown = (event:KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      if (showTeamCode) setShowTeamCode(false);
      else if (showJoin) setShowJoin(false);
      else if (showCreateSquad) setShowCreateSquad(false);
      else if (showCreate) setShowCreate(false);
      else if (showAccount) setShowAccount(false);
    };
    window.addEventListener('keydown',onKeyDown);
    return () => window.removeEventListener('keydown',onKeyDown);
  },[showAccount,showCreate,showCreateSquad,showTeamCode,showJoin]);
  const flash = (s:string) => { setNotice(s); window.setTimeout(()=>setNotice(''),4000); };
  const createEvent = async () => {
    if (!name.trim()) return flash('Enter an event name first.');
    const organizerToken = token();
    try {
      const r = await api.post('/api/events',{name:name.trim(),game,type,format,mode,matches,groups,teamLimit,scoringMode:'ffws',eliminationPointsPerKill:1,placementPoints:[12,9,8,7,6,5,4,3,2,1,0,0],organizerToken},{Authorization:'Bearer '+playerToken});
      const id = r.data.event.id as string;
      setOrganizerTokens(v=>({...v,[id]:organizerToken}));
      setName(''); setShowCreate(false); location.hash = `manage=${id}&key=${organizerToken}`; setTab('Manage'); await refresh(id);
      flash('Event published! Save your private organizer link before closing this device.');
      const link = location.origin + location.pathname + '#manage=' + id + '&key=' + organizerToken;
      await navigator.clipboard?.writeText(link).catch(()=>{});
    } catch(e:any) { flash(e?.response?.data?.error || 'Event could not be created.'); }
  };
  const submitAccount = async () => {
    if(!accountUsername.trim()||!accountPassword)return flash('Enter your username and password.');
    try{const endpoint=accountMode==='register'?'/api/players/register':'/api/players/login';const payload=accountMode==='register'?{username:accountUsername,displayName:accountDisplayName,password:accountPassword}:{username:accountUsername,password:accountPassword};const response=await api.post(endpoint,payload);setPlayerToken(response.data.token);localStorage.setItem('ca-player-token',response.data.token);setPlayerProfile(response.data.profile);setShowAccount(false);setAccountPassword('');setTab('Profile');flash(accountMode==='register'?'Your player profile and permanent CAID have been created.':'Welcome back to ClutchArena.');}catch(e:any){flash(e?.response?.data?.error||'Account action failed.');}
  };
  const registerSolo = async () => {
    if(!active||!playerToken)return flash('Sign in to your individual player profile first.');
    try{const response=await api.post('/api/events/'+encodeURIComponent(active.id)+'/players/register',{}, {Authorization:'Bearer '+playerToken});const accessToken=response.data.accessToken as string;setTeamTokens(v=>({...v,[response.data.entrant.id]:accessToken}));await refresh(active.id);flash('You are registered for this solo event. Your player profile is linked.');}catch(e:any){flash(e?.response?.data?.error||'Solo registration failed.');}
  };
  const signOutPlayer = () => {setPlayerToken('');setPlayerProfile(null);localStorage.removeItem('ca-player-token');flash('You have signed out.');};
  const createSquad = async () => {
     if(!playerToken||!playerProfile){setShowAccount(true);return flash('Sign in to your player account to create a team.');}
     if(!squadName.trim())return flash('Enter a team name.');
     if(!/^\d{5,20}$/.test(squadGameUid.trim()))return flash('Enter a valid game UID (5–20 digits).');
     try{const response=await api.post('/api/teams',{name:squadName.trim(),uid:squadGameUid.trim(),logo:squadLogo},{Authorization:'Bearer '+playerToken});const squad=response.data.squad as Squad;setSquads(v=>[...v.filter(s=>s.id!==squad.id),squad]);setSquadCodes(v=>({...v,[squad.id]:squad.inviteCode||''}));setCreatedTeamCode(squad.inviteCode||'');setShowCreateSquad(false);setShowTeamCode(true);setSquadName('');setSquadGameUid('');setSquadLogo('');flash('Team created. Share the invite code so players can join with their own accounts.');}
     catch(e:any){flash(e?.response?.data?.error||'Team could not be created.');}
   };
   const createTeamInvite = async (squad:Squad) => {
     if(!playerToken)return flash('Sign in to manage your team.');
     try{const r=await api.post('/api/teams/'+encodeURIComponent(squad.id)+'/invite',{}, {Authorization:'Bearer '+playerToken});setSquadCodes(v=>({...v,[squad.id]:r.data.inviteCode}));setSquads(v=>v.map(s=>s.id===squad.id?{...s,inviteCode:r.data.inviteCode}:s));flash('New team invite created. Share it with your teammate.');}
     catch(e:any){flash(e?.response?.data?.error||'Could not create invite.');}
   };
   const deleteSquad = async (squad:Squad) => {
     if(!playerToken)return flash('Sign in to manage your team.');
     if(squad.role!=='Captain')return flash('Only the team captain can delete this team.');
     if(!window.confirm('Permanently delete "'+squad.name+'"? Its registrations will also be removed from every event and the points tables will be recalculated. This cannot be undone.'))return;
     try{
       const response=await api.delete('/api/teams/'+encodeURIComponent(squad.id),{},{Authorization:'Bearer '+playerToken});
       const removedIds=(response.data.deletedTeamIds||[]) as string[];
       setSquads(current=>current.filter(item=>item.id!==squad.id));
       setSquadCodes(current=>{const next={...current};delete next[squad.id];return next;});
       setTeamTokens(current=>{const next={...current};removedIds.forEach(id=>delete next[id]);return next;});
       await refresh(activeId);
       flash('Team deleted. Its event registrations and points-table entries were removed.');
     }catch(e:any){flash(e?.response?.data?.error||'Team could not be deleted.');}
   };
   const joinSquadByCaid = async () => {
     if(!playerToken){setAccountMode('login');setShowAccount(true);return flash('Sign in to your player account first.');}
     const value=captainCaid.trim().toUpperCase();
     if(!/^CAID-[A-F0-9]{8}$/.test(value))return flash('Enter the captain CAID, for example CAID-1A2B3C4D.');
     if(!/^\d{5,20}$/.test(joinGameUid.trim()))return flash('Enter your game UID (5–20 digits).');
     try{const r=await api.post('/api/teams/join-by-caid',{captainCaid:value,uid:joinGameUid.trim()},{Authorization:'Bearer '+playerToken});setSquads(v=>[...v.filter(s=>s.id!==r.data.squad.id),r.data.squad]);setCaptainCaid('');setJoinGameUid('');setShowCreateSquad(false);flash('You joined '+r.data.squad.name+' using the captain CAID.');}
     catch(e:any){flash(e?.response?.data?.error||'Could not join this team.');}
   };
   const leaveSquad = async (squad:Squad) => {
     if(!playerToken)return flash('Sign in to manage your team.');
     if(squad.role==='Captain')return flash('Captains must delete their team instead of leaving it.');
     if(!window.confirm('Leave '+squad.name+'? Your player will be removed from the team roster and its event registrations.'))return;
     try{
       await api.delete('/api/teams/'+encodeURIComponent(squad.id)+'/leave',{},{Authorization:'Bearer '+playerToken});
       setSquads(current=>current.filter(item=>item.id!==squad.id));
       await refresh(activeId);
       flash('You left '+squad.name+'.');
     }catch(e:any){flash(e?.response?.data?.error||'Could not leave this team.');}
   };
   const joinSquad = async () => {
     if(!playerToken){setAccountMode('login');setShowAccount(true);return flash('Sign in to your player account first.');}
     if(!/^CA-[A-Fa-f0-9]{8}$/.test(joinSquadCode.trim()))return flash('Enter the team invite code.');
     if(!/^\d{5,20}$/.test(joinGameUid.trim()))return flash('Enter your game UID (5–20 digits).');
     try{const r=await api.post('/api/teams/join',{inviteCode:joinSquadCode.trim(),uid:joinGameUid.trim()},{Authorization:'Bearer '+playerToken});setSquads(v=>[...v.filter(s=>s.id!==r.data.squad.id),r.data.squad]);setJoinSquadCode('');setJoinGameUid('');flash('You joined '+r.data.squad.name+'. Your profile is now part of the team.');}
     catch(e:any){flash(e?.response?.data?.error||'Could not join this team.');}
   };
   const registerTeam = async () => {
    if(!active)return flash('Choose an event first.');
    if(!playerToken||!playerProfile)return flash('Sign in to your player account first.');
    if(!registrationSquadId)return flash('Select one of your teams first.');
    try{
      const response=await api.post('/api/events/'+encodeURIComponent(active.id)+'/teams/register-squad',{squadId:registrationSquadId},{Authorization:'Bearer '+playerToken});
      const accessToken=response.data.accessToken as string;
      setTeamTokens(v=>({...v,[response.data.team.id]:accessToken}));
      setShowJoin(false);await refresh(active.id);
      location.hash='team='+response.data.team.id+'&key='+accessToken;setTab('Team');setTeamPortalEvent(active.id);
      const teamLink=location.origin+location.pathname+'#team='+response.data.team.id+'&key='+accessToken;
      await navigator.clipboard?.writeText(teamLink).catch(()=>{});
      flash('Your squad is registered! The private team access link was copied.');
    }catch(e:any){flash(e?.response?.data?.error||'Registration failed.');}
  };
  const saveRegistrationSettings = async () => {
    if (!active) return;
    const open=localToIso(registrationOpensAt), close=localToIso(registrationClosesAt);
    if(open && close && new Date(close)<=new Date(open)) return flash('Registration closing time must be after opening time.');
    const groupsValue=active.type==='Tournament'?manageGroups:0;
    const cap=active.type==='Tournament'?groupsValue*12:manageTeamLimit;    if(cap>0 && activeTeams.length>cap) return flash('The new limit cannot be lower than the number of teams already registered.');    await manage({groups:groupsValue,teamLimit:cap,registrationOpensAt:open,registrationClosesAt:close});
  };
  const updateTeamSlot = async (team:Team) => {
    if (!active) return;
    const slot=Number(slotDraft[team.id] ?? team.slot);
    const maximum=active.type==='Tournament'?(active.groups||1)*12:(active.teamLimit||10000);
    if (!Number.isInteger(slot)||slot<1||slot>maximum) return flash('Choose a valid slot within this event capacity.');
    const key=organizerTokens[active.id];
    if (!key) return flash('Organizer access is required.');
    try {
      await api.put('/api/events/'+encodeURIComponent(active.id)+'/teams/'+encodeURIComponent(team.id),{organizerToken:key,slot});
      await refresh(active.id);
      flash(`${team.name} assigned to Slot ${slot}.`);
    } catch(e:any) { flash(e?.response?.data?.error||'Team slot could not be updated.'); }
  };
  const updateLobbySquad = async (team:Team) => {
    if(!active) return;
    const lobbySquadNumber=Number(lobbySquadDraft[team.id] ?? team.slot);
    if(!Number.isInteger(lobbySquadNumber)||lobbySquadNumber<1||lobbySquadNumber>12) return flash('In-game squad number must be between 1 and 12.');
    const key=organizerTokens[active.id]; if(!key) return flash('Organizer access is required.');
    try { await api.put('/api/events/'+encodeURIComponent(active.id)+'/teams/'+encodeURIComponent(team.id),{organizerToken:key,lobbySquadNumber,matchNumber:selectedMatch+1}); await refresh(active.id); flash(team.name+' mapped to in-game Squad '+lobbySquadNumber+' for Match '+(selectedMatch+1)+'.'); }
    catch(e:any) { flash(e?.response?.data?.error||'Lobby squad mapping could not be saved.'); }
  };
  const saveScoringSettings = async () => {
    if(!active) return;
    await manage({scoringMode:'ffws',eliminationPointsPerKill:1,placementPoints:[12,9,8,7,6,5,4,3,2,1,0,0]});
    flash('Official Free Fire scoring rules are fixed for every event.');
  };
  const exportOverallStandings = async () => {
    if (!active) return flash('Choose an event before exporting standings.');
    const rows=sorted;
    const width=1400, headerHeight=190, rowHeight=62, footerHeight=74;
    const height=headerHeight+Math.max(1,rows.length)*rowHeight+footerHeight;
    const canvas=document.createElement('canvas');
    canvas.width=width; canvas.height=height;
    const ctx=canvas.getContext('2d');
    if(!ctx) return flash('Could not generate the standings image in this browser.');
    ctx.fillStyle='#090b16'; ctx.fillRect(0,0,width,height);
    const gradient=ctx.createLinearGradient(0,0,width,headerHeight); gradient.addColorStop(0,'#21183e'); gradient.addColorStop(1,'#101626');
    ctx.fillStyle=gradient; ctx.fillRect(0,0,width,headerHeight);
    ctx.fillStyle='#a993ff'; ctx.font='700 22px Arial'; ctx.fillText('FOREVER GAMING  /  CLUTCHARENA',54,48);
    ctx.fillStyle='#ffffff'; ctx.font='800 46px Arial'; ctx.fillText('OVERALL STANDINGS',54,108);
    ctx.fillStyle='#c6bddf'; ctx.font='22px Arial'; ctx.fillText(`${active.name}  •  ${active.game}  •  ${active.type}`,54,150);
    ctx.fillStyle='#a993ff'; ctx.font='700 18px Arial';
    const columns=[{label:'RANK',x:54},{label:'TEAM / SQUAD',x:180},{label:'GROUP / SLOT',x:690},{label:'BOOYAHS',x:900},{label:'KILLS',x:1080},{label:'TOTAL POINTS',x:1200}];
    columns.forEach(c=>ctx.fillText(c.label,c.x,headerHeight+36));
    rows.forEach((team,index)=>{
      const y=headerHeight+rowHeight*(index+1);
      ctx.fillStyle=index%2===0?'#151b2b':'#101625'; ctx.fillRect(36,y-8,width-72,rowHeight);
      ctx.fillStyle=index===0?'#f2d38c':'#e8e9f5'; ctx.font='700 24px Arial'; ctx.fillText(String(index+1),54,y+30);
      ctx.fillStyle='#ffffff'; ctx.font='700 22px Arial'; ctx.fillText(String(team.name).slice(0,28),180,y+30);
      ctx.fillStyle='#aeb7cc'; ctx.font='20px Arial'; ctx.fillText(`${team.group||'Open'}  /  ${team.slot}`,690,y+30);
      ctx.fillText(String(team.booyahs),900,y+30); ctx.fillText(String(team.kills),1080,y+30);
      ctx.fillStyle='#c6b4ff'; ctx.font='800 24px Arial'; ctx.fillText(String(team.total),1200,y+30);
    });
    ctx.fillStyle='#7f8aa5'; ctx.font='16px Arial'; ctx.fillText(`Generated ${new Date().toLocaleString()}  •  ClutchArena overall points table`,54,height-28);
    const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/png'));
    if(!blob) return flash('Standings image could not be created.');
    const url=URL.createObjectURL(blob); const link=document.createElement('a');
    link.href=url; link.download=`${active.name.replace(/[^a-z0-9]+/gi,'-').toLowerCase()}-overall-standings.png`;
    document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
    flash('Overall standings photo generated and downloaded as PNG.');
  };
  const markEventCompleted = async () => {
    if(!active) return;
    const key=organizerTokens[active.id];
    if(!key) return flash('Organizer access is required.');
    try {
      await api.put('/api/events/'+encodeURIComponent(active.id),{organizerToken:key,status:'Completed'});
      await exportOverallStandings();
      await refresh(active.id);
      flash('Event completed. Standings photo downloaded; this event will be automatically deleted after 10 days.');
    } catch(e:any) { flash(e?.response?.data?.error||'Could not complete this event.'); }
  };
  const deleteEvent = async () => {
    if(!active) return;
    const key=organizerTokens[active.id];
    if(!key) return flash('Organizer access is required.');
    if(!window.confirm(`Permanently delete “${active.name}” and all its registered teams? This cannot be undone. Download the standings photo first if you need it.`)) return;
    try {
      await api.delete('/api/events/'+encodeURIComponent(active.id),{organizerToken:key});
      setOrganizerTokens(current=>{const next={...current};delete next[active.id];return next;});
      setTeamTokens(current=>{const next={...current};teams.filter(team=>team.eventId===active.id).forEach(team=>delete next[team.id]);return next;});
      setActiveId(''); await refresh(''); setTab('Discover');
      flash('Event and its registered teams were deleted.');
    } catch(e:any) { flash(e?.response?.data?.error||'Event could not be deleted.'); }
  };
  const deleteHostedEvent = async (event:EventItem) => {
    const key=organizerTokens[event.id];
    if(!key) return flash('Organizer access is required.');
    if(!window.confirm(`Permanently delete “${event.name}” and all its registered teams? This cannot be undone.`)) return;
    try {
      await api.delete('/api/events/'+encodeURIComponent(event.id),{organizerToken:key});
      setOrganizerTokens(current=>{const next={...current};delete next[event.id];return next;});
      setTeamTokens(current=>{const next={...current};teams.filter(team=>team.eventId===event.id).forEach(team=>delete next[team.id]);return next;});
      if(activeId===event.id) setActiveId('');
      await refresh('');
      flash('Event and its registered teams were deleted.');
    } catch(e:any) { flash(e?.response?.data?.error||'Event could not be deleted.'); }
  };
  const saveAutoScheduleSettings = async () => {
    if (!active) return;
    if (autoScheduleStartAt && Number.isNaN(new Date(autoScheduleStartAt).getTime())) return flash('Choose a valid first match time.');
    const minimum=active.type==='Tournament'?5:1; const maximum=active.type==='Tournament'?240:2;
    await manage({autoScheduleStartAt:localToIso(autoScheduleStartAt),matchIntervalMinutes:Math.max(minimum,Math.min(maximum,matchIntervalMinutes))});
  };
  const updateScheduleStatus = async (status:'Delayed'|'Cancelled'|'Completed') => {
    if (!active || !selectedScheduleId) return flash('Select a group match first.');
    const targetId=selectedScheduleId || active.matchSchedule?.[0]?.id;
    if (!targetId) return flash('No scheduled match is available.');
    const schedule=(active.matchSchedule||[]).map(slot=>slot.id===targetId?{...slot,status,updatedAt:new Date().toISOString(),delayReason:status==='Delayed'?'Awaiting manager reschedule':undefined}:slot);
    await manage({matchSchedule:schedule});
  };
  const rescheduleSelectedMatch = async () => {
    const targetId=selectedScheduleId || active?.matchSchedule?.[0]?.id;    if (!active || !targetId || !rescheduleAt) return flash('Select a match and its new date/time.');
    const slot=(active.matchSchedule||[]).find(item=>item.id===targetId);
    if (!slot) return flash('That match slot is no longer available. Refresh the event.');
    const schedule=(active.matchSchedule||[]).map(item=>item.id===targetId?{...item,startsAt:localToIso(rescheduleAt),status:'Scheduled' as const,delayReason:undefined,updatedAt:new Date().toISOString()}:item);
    await manage({matchSchedule:schedule}); setRescheduleAt('');
    flash('Match rescheduled. Its teams remain in the same group and available for the new time.');
  };
  const installApp = async () => {
    if (!installPrompt) return flash('To install: open your browser menu and choose Add to Home screen or Install app.');
    try { await installPrompt.prompt(); const result=await installPrompt.userChoice; setInstallPrompt(null); flash(result?.outcome==='accepted'?'ClutchArena installation started.':'You can install ClutchArena later from your browser menu.'); }
    catch { flash('Use your browser menu and choose Add to Home screen.'); }
  };
  const manage = async (patch:Record<string,unknown>) => {
    if (!active) return;
    const key = organizerTokens[active.id];
    if (!key) return flash('Open your private organizer link on this device to manage this event.');
    try {
      if ('roomId' in patch || 'roomPassword' in patch || 'groupRooms' in patch) {
        const savedRoom = await api.put('/api/events/'+encodeURIComponent(active.id)+'/room',{organizerToken:key,...patch,roomReleaseMinutes:10});
        setRoomId(savedRoom.data.roomId || '');
        setRoomPassword(savedRoom.data.roomPassword || '');
        if(patch.groupRooms)setGroupRoomDraft(patch.groupRooms as any);
        await refresh(active.id);
        flash(active.type==='Tournament'?'Group room credentials saved. Each group has its own ID and password.':'Scrim room credentials saved.');
      } else {
        await api.put('/api/events/'+encodeURIComponent(active.id),{organizerToken:key,...patch});
        await refresh(active.id);
        flash('Event updated for everyone.');
      }
    } catch(e:any) { flash(e?.response?.data?.error || 'Update failed. Check your private organizer link.'); }
  };
  const confirmResult = async (team:Team) => {
    if (!active) return;
    const draft = resultDraft[team.id+'-'+selectedMatch] || {placement:1,kills:0};
    const placementLimit=active.type==='Tournament'?activeTeams.filter(item=>item.group===team.group).length:activeTeams.length;
    if (!Number.isInteger(draft.placement) || draft.placement<1 || draft.placement>placementLimit || !Number.isInteger(draft.kills) || draft.kills<0 || draft.kills>999) return flash('Enter a placement within this match group and a kill count from 0 to 999.');
    const key = organizerTokens[active.id];
    if (!key) return flash('Organizer access is required to confirm results.');
    const results = [...(team.results || [])];
    results[selectedMatch] = {...draft,confirmed:true};
    try { await api.put('/api/events/'+encodeURIComponent(active.id)+'/teams/'+encodeURIComponent(team.id),{organizerToken:key,results}); await refresh(active.id); flash('Confirmed result saved and standings recalculated.'); }
    catch(e:any) { flash(e?.response?.data?.error || 'Result could not be saved.'); }
  };
  const openRoom = async (team:Team) => {
    const accessToken = teamTokens[team.id];
    if (!accessToken) return flash('Import this team’s private access link to view its match room.');
    try { const r=await api.post('/api/events/'+encodeURIComponent(active!.id)+'/room',{teamId:team.id,accessToken});setRoom(r.data.room); }
    catch(e:any) { flash(e?.response?.data?.error || 'Room details are not available yet.'); }
  };
  const importTeamLink = () => { const raw=prompt('Paste the private team access link:');if(!raw)return;try{const u=new URL(raw);const id=u.hash.match(/team=([^&]+)/)?.[1];const key=u.hash.match(/key=([^&]+)/)?.[1];if(!id||!key)throw new Error();const decoded=decodeURIComponent(id);location.hash=`team=${decoded}&key=${key}`;setTeamTokens(v=>({...v,[decoded]:key}));setTab('Team');void refresh(undefined,decoded);flash('Team workspace opened.');}catch{flash('That team access link is not valid or its event was deleted.');} };
  const sorted = useMemo(()=>activeTeams.map(t=>{const done=(t.results||[]).filter(r=>r.confirmed);return {...t,kills:done.reduce((n,r)=>n+r.kills,0),booyahs:done.filter(r=>r.placement===1).length,total:done.reduce((n,r)=>n+score(r,active?.eliminationPointsPerKill??1,active?.placementPoints||points),0),match:done[0]};}).sort((a,b)=>b.total-a.total||b.booyahs-a.booyahs||b.kills-a.kills),[activeTeams,active?.eliminationPointsPerKill,active?.placementPoints]);
  const matchSorted = useMemo(()=>activeTeams.map(t=>{const r=t.results?.[selectedMatch]||{placement:0,kills:0,confirmed:false};return {...t,result:r,matchPoints:r.confirmed?score(r,active?.eliminationPointsPerKill??1,active?.placementPoints||points):0};}).sort((a,b)=>(a.result.placement||999)-(b.result.placement||999)||b.matchPoints-a.matchPoints),[activeTeams,selectedMatch,active?.eliminationPointsPerKill,active?.placementPoints]);
  const filtered = events.filter(e=>(e.name+' '+e.game+' '+e.type).toLowerCase().includes(search.toLowerCase()));
  const linkedSquads = useMemo(()=>{
    // The public Team directory lists every squad actually created through event registration.
    // Private access links are still required for room credentials and team-only actions.
    const ownedTeamIds=new Set(Object.keys(teamTokens));
    const linked=teams.filter(team=>!squads.some(squad=>squad.id===team.squadId) && ownedTeamIds.has(team.id) && !!team.name?.trim() && Array.isArray(team.roster) && team.roster.length>0);
    const unique=new Map<string,Team>();
    linked.forEach(team=>{const key=team.name.trim().toLowerCase();if(!unique.has(key))unique.set(key,team);});
    return Array.from(unique.values()).map(team=>{
      const key=team.name.trim().toLowerCase();
      const eventTeams=teams.filter(item=>item.name.trim().toLowerCase()===key);
      const eventIds=new Set(eventTeams.map(item=>item.eventId));
      const activeEvents=events.filter(event=>eventIds.has(event.id)&&event.status!=='Completed').map(event=>({event,team:eventTeams.find(item=>item.eventId===event.id)!}));
      const completedEvents=events.filter(event=>eventIds.has(event.id)&&event.status==='Completed').map(event=>({event,team:eventTeams.find(item=>item.eventId===event.id)!}));
      const archived=teamHistory.filter(item=>item.teamName.trim().toLowerCase()===key);
      const kills=eventTeams.reduce((sum,item)=>sum+item.results.filter(result=>result.confirmed).reduce((n,result)=>n+result.kills,0),0)+archived.reduce((sum,item)=>sum+item.kills,0);
      const pointsTotal=eventTeams.reduce((sum,item)=>sum+item.results.filter(result=>result.confirmed).reduce((n,result)=>n+score(result),0),0)+archived.reduce((sum,item)=>sum+item.totalPoints,0);
      const booyahs=eventTeams.reduce((sum,item)=>sum+item.results.filter(result=>result.confirmed&&result.placement===1).length,0)+archived.reduce((sum,item)=>sum+item.booyahs,0);
      return {team,activeEvents,completedEvents,archived,kills,pointsTotal,booyahs};
    });
  },[teamTokens,teams,events,teamHistory]);
  useEffect(() => {
    if (!linkedSquads.length) { setSelectedSquadId(''); return; }
    if (!linkedSquads.some(squad=>squad.team.id===selectedSquadId)) setSelectedSquadId(linkedSquads[0].team.id);
  },[linkedSquads,selectedSquadId]);
  const visibleSquads = selectedSquadId ? linkedSquads.filter(squad=>squad.team.id===selectedSquadId) : linkedSquads.slice(0,1);
  const leaveTeamDashboard = () => {
    history.pushState({clutchTab:'Discover'},'',location.pathname+location.search);
    setRoom(null); setTeamDetailSquadId(''); setTeamView('overview'); setTab('Discover');
    document.getElementById('events')?.scrollIntoView({behavior:'smooth',block:'start'});
  };
  const startTeamCreation = () => { setSquadName('');setSquadRoster('');setSquadGameUid(playerProfile?.uid||'');setJoinGameUid(playerProfile?.uid||'');setSquadLogo('');setShowCreateSquad(true); };
  const isOrganizer = !!active && !!organizerTokens[active.id];
  const navigateTab = (next:string) => { history.pushState({clutchTab:next},'',location.pathname+location.search); setTab(next); };
  useEffect(() => {
    const onPopState = (event:PopStateEvent) => {
      const hash = new URLSearchParams(location.hash.replace(/^#/,''));
      if (hash.has('manage')) setTab('Manage');
      else if (hash.has('team')) setTab('Team');
      else if (hash.has('watch')) setTab('Standings');
      else setTab(event.state?.clutchTab || 'Discover');
    };
    window.addEventListener('popstate',onPopState);
    return () => window.removeEventListener('popstate',onPopState);
  },[]);
  const copyViewerLink = () => { if(!active) return; copy(location.origin+location.pathname+'#watch='+active.id); };
  const copy = async (value:string) => { try { await navigator.clipboard.writeText(value); flash('Copied to clipboard.'); } catch { flash('Copy is unavailable in this browser.'); } };
  const importOrganizerLink = () => { const raw=prompt('Paste your private organizer link:'); if(!raw)return;try{const u=new URL(raw);const id=u.hash.match(/manage=([^&]+)/)?.[1];const key=u.hash.match(/key=([^&]+)/)?.[1];if(!id||!key)throw new Error();const decoded=decodeURIComponent(id);location.hash=`manage=${decoded}&key=${key}`;setOrganizerTokens(v=>({...v,[decoded]:key}));setActiveId(decoded);setTab('Manage');void (async()=>{await refresh(decoded);try{const savedRoom=await api.post('/api/events/'+encodeURIComponent(decoded)+'/organizer-room',{organizerToken:key});setRoomId(savedRoom.data.roomId||'');setRoomPassword(savedRoom.data.roomPassword||'');setGroupRoomDraft(savedRoom.data.groupRooms||{});}catch{setRoomId('');setRoomPassword('');setGroupRoomDraft({});}})();flash('Manager workspace opened.');}catch{flash('That organizer link is not valid or the event was deleted.');} };

  return <div className={'shell role-'+roleMode+' tab-'+tab.toLowerCase().replace(' ','-')}>
    <header className="top"><a className="brand" href="#"><span className="brand-mark">C</span><span>CLUTCH<strong>ARENA</strong><small>INDIA ESPORTS HUB</small></span></a><nav><button className={tab==='Discover'?'on':''} aria-current={tab==='Discover'?'page':undefined} onClick={()=>navigateTab('Discover')}>Discover</button><button className={tab==='Standings'?'on':''} aria-current={tab==='Standings'?'page':undefined} onClick={()=>navigateTab('Standings')}>Standings</button>{Object.keys(organizerTokens).length>0&&<button className={tab==='Manage'?'on':''} aria-current={tab==='Manage'?'page':undefined} onClick={()=>navigateTab('Manage')}>Manager</button>}{Object.keys(organizerTokens).length>0&&<button className={tab==='My events'?'on':''} aria-current={tab==='My events'?'page':undefined} onClick={()=>{navigateTab('My events');void refresh('');}}>My events</button>}<button className={tab==='Team'?'on':''} aria-current={tab==='Team'?'page':undefined} onClick={()=>{setTeamDetailSquadId('');setTeamView('overview');navigateTab('Team');void refresh(undefined);}}>My team</button><button className={tab==='Profile'?'on':''} aria-current={tab==='Profile'?'page':undefined} onClick={()=>navigateTab('Profile')}>Profile</button>{playerProfile&&<button className={tab==='Reports'?'on':''} aria-current={tab==='Reports'?'page':undefined} onClick={()=>navigateTab('Reports')}>Reports {eventReports.length>0?'('+eventReports.length+')':''}</button>}</nav><div className="top-actions"><button className="outline" onClick={installApp}><Download size={14}/> Install app</button><button className="outline" onClick={importOrganizerLink}>Organizer access</button><button className="outline" onClick={importTeamLink}>Team access</button><button className="outline account-action" onClick={()=>{if(playerProfile)navigateTab('Profile');else{setAccountMode('login');setShowAccount(true);}}}>{playerProfile?playerProfile.displayName:'Login / Sign up'}</button><button className="primary" onClick={()=>setShowCreate(true)}><Plus size={16}/> Host event</button></div></header>
    <nav className="mobile-nav" aria-label="Main navigation">
      <button className={tab==='Discover'?'on':''} aria-current={tab==='Discover'?'page':undefined} onClick={()=>navigateTab('Discover')}><Gamepad2 size={18}/><span>Discover</span></button>
      <button className={tab==='Standings'?'on':''} aria-current={tab==='Standings'?'page':undefined} onClick={()=>navigateTab('Standings')}><BarChart3 size={18}/><span>Standings</span></button>
      <button className={tab==='Team'?'on':''} aria-current={tab==='Team'?'page':undefined} onClick={()=>{navigateTab('Team');void refresh(activeId);}}><Users size={18}/><span>My team</span></button>
      <button className={tab==='Profile'?'on':''} aria-current={tab==='Profile'?'page':undefined} onClick={()=>navigateTab('Profile')}><Award size={18}/><span>Profile</span></button>
      {Object.keys(organizerTokens).length>0&&<button className={tab==='Manage'?'on':''} aria-current={tab==='Manage'?'page':undefined} onClick={()=>navigateTab('Manage')}><ShieldCheck size={18}/><span>Manage</span></button>}
      {Object.keys(organizerTokens).length>0&&<button className={tab==='My events'?'on':''} aria-current={tab==='My events'?'page':undefined} onClick={()=>{navigateTab('My events');void refresh('');}}><CalendarDays size={18}/><span>My events</span></button>}
      {playerProfile&&<button className={tab==='Reports'?'on':''} aria-current={tab==='Reports'?'page':undefined} onClick={()=>navigateTab('Reports')}><Trophy size={18}/><span>Reports</span></button>}
    </nav>
    <main>
      <section className="hero"><div className="hero-copy"><div className="eyebrow"><span className="live-dot"/> THE COMMUNITY SCRIM & TOURNAMENT PLATFORM</div><h1>Build your squad.<br/><em>Own the arena.</em></h1><p>Discover Free Fire India and Free Fire MAX solo and squad events, create your player profile, register, host tournaments and follow every point on one competitive platform.</p><div className="hero-buttons"><button className="primary big" onClick={()=>{setTab('Discover');document.getElementById('events')?.scrollIntoView({behavior:'smooth'});}}>Find an event <ArrowRight size={17}/></button><button className="outline big" onClick={()=>setShowCreate(true)}>Create your tournament</button></div><div className="trust"><span><ShieldCheck size={15}/> Open community platform</span><span><Users size={15}/> Unlimited team slots</span><span><Activity size={15}/> Shared online standings</span></div></div><div className="hero-art"><div className="ring ring-one"/><div className="ring ring-two"/><div className="hero-cup"><Trophy size={74}/></div><div className="float-card card-a"><Swords size={17}/><span>SCRIMS<strong>OPEN NOW</strong></span></div><div className="float-card card-b"><Award size={17}/><span>CHAMPIONS<strong>START HERE</strong></span></div></div></section>
      <section className="stats"><div><small>LIVE EVENTS</small><b>{events.length}</b></div><div><small>REGISTERED PLAYERS / SQUADS</small><b>{teams.length}</b></div><div><small>GAMES SUPPORTED</small><b>02</b></div><div><small>COMMUNITY ACCESS</small><b>OPEN</b></div></section>
      <section className="app-about" id="about"><div className="about-copy"><div className="eyebrow">THE CLUTCHARENA APP</div><h2>Your esports hub.<br/><em>Ready on your phone.</em></h2><p>ClutchArena brings community scrims and tournaments into one place. Discover events, register a four-player squad, follow group schedules, check room details and track live standings.</p><button className="primary big" onClick={installApp}>Install ClutchArena <ArrowRight size={16}/></button><small>Install from your browser. No app-store account required for the web app.</small></div><div className="feature-grid"><div><Trophy/><b>Solo & squad events</b><span>Individual player brackets or team groups with automatic schedules.</span></div><div><CalendarDays/><b>Match planner</b><span>Published times with delay and reschedule controls.</span></div><div><Users/><b>Team registration</b><span>Squad slots and group allocation in one place.</span></div><div><BarChart3/><b>Points tables</b><span>Match-wise and overall standings.</span></div><div><ShieldCheck/><b>Private room info</b><span>Room credentials restricted to registered teams.</span></div><div><Gamepad2/><b>FFI & FFM</b><span>Community events for Free Fire India and MAX.</span></div></div></section>
      <section id="events" className="content page-transition" key={tab+"-"+(tab==="Team"?(teamDetailSquadId||teamView):"")} data-active-tab={tab}>
        <div className="section-head"><div><div className="eyebrow">PLAY • COMPETE • HOST</div><h2>{tab==='Standings'?'Community standings':tab==='Manage'?'Event control room':tab==='My events'?'My hosted events':'Find your next match'}</h2><p>{tab==='My events'?'View and manage every tournament and scrim linked to your organizer access.':'Browse open competitions or create an event for your own community.'}</p></div><div className="head-actions"><button className="outline" onClick={()=>void refresh(activeId)}><RefreshCw size={15}/> Refresh</button><button className="primary" onClick={()=>setShowCreate(true)}><Plus size={15}/> Host event</button></div></div>
        {notice&&<div className="notice" role="status">{notice}<button onClick={()=>setNotice('')}><X size={15}/></button></div>}
        <>{(tab==='Manage'||tab==='Standings')&&<section className="panel workspace-event-picker"><div className="panel-head"><h3>{tab==='Manage'?<><ShieldCheck size={17}/> Your hosted events</>:<><BarChart3 size={17}/> Choose an event to view standings</>}</h3><span>{(tab==='Manage'?events.filter(e=>!!organizerTokens[e.id]):events).length} EVENTS</span></div>{(tab==='Manage'?events.filter(e=>!!organizerTokens[e.id]):events.filter(e=>e.status!=='Completed')).length===0?<div className="empty"><Trophy size={28}/><b>{tab==='Manage'?'No hosted events on this device':'No active events available'}</b><p>{tab==='Manage'?'Host an event or import your private organizer link to manage it.':'When an event is published, it will appear here.'}</p>{tab==='Manage'&&<button className="primary" onClick={()=>setShowCreate(true)}>Host an event</button>}</div>:<div className="event-list">{(tab==='Manage'?events.filter(e=>!!organizerTokens[e.id]):events.filter(e=>e.status!=='Completed')).map(e=><button className={'event-row '+(active?.id===e.id?'selected':'')} key={e.id} onClick={()=>{if(tab==='Manage'){void openManagerEvent(e.id);}else{setActiveId(e.id);setSelectedMatch(0);setRoom(null);void refresh(e.id);}}}><span className="game-icon">{e.type==='Tournament'?'🏆':'⚔️'}</span><span className="event-info"><b>{e.name}</b><small>{e.type} · {e.game} · {teams.filter(t=>t.eventId===e.id).length} teams</small><small>{e.status}</small></span><ChevronRight size={15}/></button>)}</div>}</section>}{tab==='My events'&&<section className="panel my-hosted-events"><div className="panel-head"><h3><Trophy size={17}/> Events you manage</h3><span>{events.filter(e=>!!organizerTokens[e.id]).length} YOUR EVENTS</span></div>{events.filter(e=>!!organizerTokens[e.id]).length===0?<div className="empty"><CalendarDays size={28}/><b>No hosted events found</b><p>Import your organizer access link or host a new tournament or scrim.</p><button className="primary" onClick={()=>setShowCreate(true)}>Host an event</button></div>:<div className="event-list">{events.filter(e=>!!organizerTokens[e.id]).map(e=><article className="event-row hosted-event-row" key={e.id}><span className="game-icon">{e.type==='Tournament'?'🏆':'⚔️'}</span><span className="event-info"><b>{e.name}</b><small>{e.type} · {e.game} · {e.mode}</small><small>{teams.filter(t=>t.eventId===e.id).length} teams registered · {e.status}</small></span><button className="outline tiny" onClick={()=>void openManagerEvent(e.id)}>Manage</button><button className="outline tiny danger-action" onClick={()=>void deleteHostedEvent(e)}>Delete</button></article>)}</div>}</section>}</><div className={'layout '+(tab==='Team'?'team-hidden':'')+(tab==='My events'?' my-events-hidden':'')+(tab==='Standings'?' standings-mode':'')+(tab==='Manage'?' manage-mode':'')}>
          <section className="panel events-panel"><div className="panel-head"><h3><Gamepad2 size={17}/> Open events</h3><span>{filtered.length} LISTED</span></div><input className="search" placeholder="Search events or game..." value={search} onChange={e=>setSearch(e.target.value)}/>{loading?<div className="empty">Loading community events…</div>:filtered.length===0?<div className="empty"><Trophy size={28}/><b>No events yet</b><p>Be the first organizer. Create a scrim or tournament and invite teams.</p><button className="primary" onClick={()=>setShowCreate(true)}>Create first event</button></div>:<div className="event-list">{filtered.map(e=><button className={'event-row '+(active?.id===e.id?'selected':'')} key={e.id} onClick={()=>{setActiveId(e.id);void refresh(e.id);}}><span className="game-icon">{e.game==='Free Fire India'?'FFI':'FFM'}</span><span className="event-info"><b>{e.name}</b><small>{e.game} · {e.mode} · {e.matches} matches</small><small>{e.type} · {e.format||'Squad'} · {e.stage} · Free entry</small></span><span className={'status '+(e.status==='Completed'?'done':'')}>{e.status}</span><ChevronRight size={15}/></button>)}</div>}</section>
          <section className="panel detail-panel">{active&&(tab!=='Manage'||isOrganizer)?<><div className="panel-head"><h3><CalendarDays size={17}/> Event details</h3><span>{active.id}</span></div><div className="event-title"><span className="eyebrow">{active.type.toUpperCase()} · {(active.format||'Squad').toUpperCase()} / {active.game.toUpperCase()}</span><h2>{active.name}</h2><p>{active.mode} · {active.matches} matches · {active.stage} · {(active.format||'Squad')==='Solo'?'Individual player entries':active.type==='Tournament'?`${active.groups||1} groups × 12 ${active.format==='Solo'?'players':'squads'} (${active.teamLimit||((active.groups||1)*12)} slots)`:(active.teamLimit?`${active.teamLimit} ${active.format==='Solo'?'player':'squad'} limit`:'Open registration')} · Free entry · {active.registrationOpensAt?`Opens ${new Date(active.registrationOpensAt).toLocaleString()}`:''} {active.registrationClosesAt?`Closes ${new Date(active.registrationClosesAt).toLocaleString()}`:''}</p></div><div className="event-actions">{active.format==='Solo'?<button className="primary" onClick={()=>playerProfile?void registerSolo():(setAccountMode('login'),setShowAccount(true))} disabled={active.status!=='Registration open'}><Users size={15}/> {playerProfile?'Register as player':'Sign in to register'}</button>:<button className="primary" onClick={()=>{setRegistrationSquadId(squads.find(s=>s.role==='Captain')?.id||'');setShowJoin(true);}} disabled={active.status!=='Registration open'}><Users size={15}/> Register your team</button>}<button className="outline" onClick={()=>setTab('Standings')}><BarChart3 size={15}/> View standings</button><button className="outline" onClick={copyViewerLink}>Copy public match-view link</button>{isOrganizer&&<button className="outline danger-action" onClick={()=>void deleteEvent()}>Delete {active.type}</button>}</div><div className="detail-stats"><div><small>{active.format==='Solo'?'PLAYERS / CAP':'SQUADS / CAP'}</small><b>{activeTeams.length} / {active.teamLimit||'∞'}</b></div><div><small>MATCHES</small><b>{active.matches}</b></div><div><small>STATUS</small><b>{active.status==='Registration open'?'OPEN':active.status.toUpperCase()}</b></div></div>{isOrganizer&&<div className="organizer-box"><div><b><ShieldCheck size={16}/> Organizer controls unlocked</b><small>Your private organizer access is active on this device.</small></div><button className="outline small" onClick={()=>copy(location.origin+location.pathname+'#manage='+active.id+'&key='+organizerTokens[active.id])}><Copy size={13}/> Copy link</button></div>}{tab==='Manage'&&isOrganizer&&<div className="manage-box"><h3>Manage this event</h3><section className="manager-section room-manager"><h4><ShieldCheck size={16}/> {active.type==="Tournament"?"Group Room IDs & Passwords":"Scrim Room ID & Password"}</h4><p className="muted">{active.type==="Tournament"?"Enter one custom room ID and password per group. Only teams in that group can access them.":"Enter the practice room credentials. Scrims use a fast 1–2 minute turnaround."}</p>{active.type==="Tournament"?Array.from({length:active.groups||1},(_,i)=>`Group ${String.fromCharCode(65+i)}`).map(group=><div className="payment-row" key={group}><b>{group}</b><div><label>Room ID<input value={groupRoomDraft[group]?.roomId||""} onChange={e=>setGroupRoomDraft(v=>({...v,[group]:{roomId:e.target.value,roomPassword:v[group]?.roomPassword||""}}))} placeholder={group+" room ID"}/></label><label>Password<input value={groupRoomDraft[group]?.roomPassword||""} onChange={e=>setGroupRoomDraft(v=>({...v,[group]:{roomId:v[group]?.roomId||"",roomPassword:e.target.value}}))} placeholder={group+" password"}/></label></div></div>):<><label>Room ID<input value={roomId} onChange={e=>setRoomId(e.target.value)} placeholder="Enter custom room ID" autoComplete="off"/></label><label>Room Password<input value={roomPassword} onChange={e=>setRoomPassword(e.target.value)} placeholder="Enter custom room password" autoComplete="off"/></label></>}<div className="modal-note"><ShieldCheck size={16}/> Room ID and password are automatically shared with each group exactly 10 minutes before each scheduled match. This timing cannot be changed.</div><button className="primary" onClick={()=>void manage(active.type==="Tournament"?{groupRooms:groupRoomDraft,roomReleaseMinutes:10}:{roomId,roomPassword,roomReleaseMinutes:10})}>Save & publish room details</button><small className="muted">{active.roomPublished?"Room details are saved and will unlock exactly 10 minutes before each scheduled match.":"Room details are not published yet."}</small></section><section className="manager-section"><h4>Team slot allotment</h4><p className="muted">Assign or change each registered squad’s lobby slot. The assigned slot is shown in the team dashboard and standings.</p>{activeTeams.length===0?<div className="schedule-empty">Registered teams will appear here.</div>:activeTeams.map(team=><div className="payment-row slot-row" key={team.id}><span><b>{team.name}</b><small>{team.group||'All teams'} · Current Slot {team.slot}</small></span><label>Slot number<input aria-label={'Slot for '+team.name} type="number" min="1" max={active.type==='Tournament'?(active.groups||1)*12:(active.teamLimit||10000)} value={slotDraft[team.id]??team.slot} onChange={e=>setSlotDraft(current=>({...current,[team.id]:Number(e.target.value)}))}/></label><button className="outline tiny" onClick={()=>void updateTeamSlot(team)}>Save slot</button></div>)}</section><section className="manager-section"><h4>In-game lobby squad mapping</h4><p className="muted">The game lobby shows squad numbers, not registered team names. Select the match and map each Clutch Arena team to the squad number shown in the Free Fire lobby. This mapping is saved separately for every match.</p>{activeTeams.map(team=><div className="payment-row slot-row" key={'lobby-'+team.id}><span><b>{team.name}</b><small>{team.group||'All teams'} · {team.roster.map(p=>p.name).join(' / ')}</small></span><label>In-game squad<input type="number" min="1" max="12" value={lobbySquadDraft[team.id]??((team as any).lobbySquadNumbers?.[String(selectedMatch+1)]||'')} onChange={e=>setLobbySquadDraft(v=>({...v,[team.id]:Number(e.target.value)}))} placeholder="1–12"/></label><button className="outline tiny" onClick={()=>void updateLobbySquad(team)}>Save mapping</button></div>)}</section><section className="manager-section"><h4>Official Free Fire scoring</h4><p className="muted">The official scoring preset is applied automatically to every tournament and scrim. Organizers cannot change scoring mode or points.</p><div className="official-scoring-table"><div><b>Placement</b><b>Points</b></div>{[1,2,3,4,5,6,7,8,9,10,11,12].map((place,index)=><div key={place}><span>{place}{place===1?'st':place===2?'nd':place===3?'rd':'th'}</span><b>{[12,9,8,7,6,5,4,3,2,1,0,0][index]}</b></div>)}<div><span>Each elimination</span><b>+1 point</b></div></div><small className="muted">Fixed rules · Applied automatically · Cannot be edited</small></section><section className="manager-section"><h4>Registration control</h4>{active.type==='Tournament'?<label>Number of groups (12 teams each)<input type="number" min="1" max="26" value={manageGroups} onChange={e=>setManageGroups(Math.max(1,Math.min(26,Number(e.target.value))))}/><small className="muted">Registration capacity: {manageGroups*12} teams</small></label>:<label>Maximum teams (0 = unlimited)<input type="number" min="0" max="10000" value={manageTeamLimit} onChange={e=>setManageTeamLimit(Math.max(0,Math.min(10000,Number(e.target.value))))}/></label>}<label>Registration opens<input type="datetime-local" value={registrationOpensAt} onChange={e=>setRegistrationOpensAt(e.target.value)}/></label><label>Registration closes<input type="datetime-local" value={registrationClosesAt} onChange={e=>setRegistrationClosesAt(e.target.value)}/></label><small className="muted">Times use this device's local timezone. Leave a date blank for no scheduled time boundary.</small><button className="primary" onClick={()=>void saveRegistrationSettings()}>Save registration settings</button><div className="manager-actions"><button className="outline" onClick={()=>void manage({status:'Registration open'})}>Open registration</button><button className="outline" onClick={()=>void manage({status:'Registration closed'})}>Close registration now</button></div></section><section className="manager-section"><h4>Automatic group match schedule</h4><p className="muted">After registration closes, ClutchArena creates every match slot for every active group. Groups play each round in parallel. The manager can change a delayed match without removing its teams.</p><label>First round starts<input type="datetime-local" value={autoScheduleStartAt} onChange={e=>setAutoScheduleStartAt(e.target.value)}/></label><label>Minutes between rounds<input type="number" min={active.type==='Tournament'?5:1} max={active.type==='Tournament'?240:2} value={matchIntervalMinutes} onChange={e=>setMatchIntervalMinutes(Math.max(active.type==='Tournament'?5:1,Math.min(active.type==='Tournament'?240:2,Number(e.target.value))))}/><small className="muted">{active.type==='Tournament'?'At least 5 minutes between tournament rounds.':'Scrim rounds are kept 1–2 minutes apart.'}</small></label><button className="primary" onClick={()=>void saveAutoScheduleSettings()}>Save automatic schedule settings</button>{(active.matchSchedule||[]).length===0?<div className="schedule-empty">The group timetable will be generated automatically when registration closes and at least one team is registered.</div>:<><div className="published-schedule manager-schedule">{[...(active.matchSchedule||[])].sort((a,b)=>new Date(a.startsAt).getTime()-new Date(b.startsAt).getTime()).map(slot=><div key={slot.id}><b>{slot.label}</b><small>{slot.group} · Match {slot.match} · {new Date(slot.startsAt).toLocaleString()}</small><span className={'schedule-status '+slot.status.toLowerCase()}>{slot.status}</span></div>)}</div><label>Select match to update<select value={selectedScheduleId || active.matchSchedule?.[0]?.id || ''} onChange={e=>setSelectedScheduleId(e.target.value)}>{(active.matchSchedule||[]).map(slot=><option key={slot.id} value={slot.id}>{slot.group} · Match {slot.match} · {slot.status}</option>)}</select></label><label>New match date and time<input type="datetime-local" value={rescheduleAt} onChange={e=>setRescheduleAt(e.target.value)}/></label><div className="manager-actions"><button className="outline" onClick={()=>void updateScheduleStatus('Delayed')}>Mark delayed</button><button className="outline" onClick={()=>void updateScheduleStatus('Cancelled')}>Mark cancelled</button><button className="outline" onClick={()=>void updateScheduleStatus('Completed')}>Mark completed</button></div><button className="primary" onClick={()=>void rescheduleSelectedMatch()}>Reschedule match</button><small className="muted">Delayed or cancelled slots can be rescheduled. Their teams stay registered in the same group and remain eligible.</small></>}</section><div className="manage-results"><h4>Confirm match results</h4><label>Match<select value={selectedMatch} onChange={e=>setSelectedMatch(Number(e.target.value))}>{Array.from({length:active.matches},(_,i)=><option value={i} key={i}>Match {i+1}</option>)}</select></label>{activeTeams.map(t=><div className="result-line" key={t.id}><b>{t.name}</b><input aria-label="Placement" type="number" min="1" max={active.type==='Tournament'?activeTeams.filter(item=>item.group===t.group).length:activeTeams.length} placeholder="Place" value={resultDraft[t.id+'-'+selectedMatch]?.placement??''} onChange={e=>setResultDraft(v=>({...v,[t.id+'-'+selectedMatch]:{placement:Number(e.target.value),kills:v[t.id+'-'+selectedMatch]?.kills||0}}))}/><div className="player-kills">{t.roster.map((player,index)=><label key={player.uid||player.name+index}>{player.name}<input aria-label={player.name+' eliminations'} type="number" min="0" max="999" placeholder="Kills" value={playerKillDraft[t.id+'-'+selectedMatch+'-'+index]??''} onChange={e=>{const key=t.id+'-'+selectedMatch+'-'+index;const value=Math.max(0,Number(e.target.value)||0);setPlayerKillDraft(v=>({...v,[key]:value}));const total=t.roster.reduce((sum,_p,i)=>sum+(i===index?value:(playerKillDraft[t.id+'-'+selectedMatch+'-'+i]||0)),0);setResultDraft(v=>({...v,[t.id+'-'+selectedMatch]:{placement:v[t.id+'-'+selectedMatch]?.placement||1,kills:total}}));}}/></label>)}</div><input aria-label="Total team kills" type="number" min="0" placeholder="Team kills" value={resultDraft[t.id+'-'+selectedMatch]?.kills??''} onChange={e=>setResultDraft(v=>({...v,[t.id+'-'+selectedMatch]:{placement:v[t.id+'-'+selectedMatch]?.placement||1,kills:Number(e.target.value)}}))}/><button className="primary small" onClick={()=>void confirmResult(t)}>Confirm</button></div>)}</div><button className="outline" onClick={()=>void manage({status:'In progress'})}>Start event</button><button className="primary" disabled={active.status==='Completed'} onClick={()=>void markEventCompleted()}>Complete event & download standings photo</button><section className="manager-section cleanup-notice"><h4>Event cleanup</h4><p className="muted">Completed events are archived and automatically deleted after 10 days. Download the overall standings PNG before the cleanup time.</p><button className="outline danger-action" onClick={()=>void deleteEvent()}>Delete this event now</button></section></div>}</>:<div className="empty"><Trophy size={28}/><b>Select an event</b><p>Choose an event or create a new competition.</p><button className="primary" onClick={()=>setShowCreate(true)}>Host an event</button></div>}</section>
        </div>
        {tab==='Team'&&<section className="team-dashboard">
          <div className="team-portal-head"><div><div className="eyebrow">SQUAD COMMAND CENTRE</div><h2>My Team</h2><p>Build your squad, explore its history and follow upcoming registered matches.</p></div><div className="team-dashboard-actions"><button className="outline" onClick={()=>{void refresh(activeId);if(playerToken)void api.get('/api/players/teams',{Authorization:'Bearer '+playerToken}).then(r=>setSquads(r.data.squads||[])).catch(()=>{});}}><RefreshCw size={14}/> Refresh</button><button className="outline" onClick={leaveTeamDashboard}>← Back to events</button></div></div>
          {!teamDetailSquadId?<>
            <div className="team-hub-actions">
              <button className="team-hub-tile create" onClick={()=>{if(!playerProfile){setAccountMode('login');setShowAccount(true);}else setShowCreateSquad(true);}}><span className="team-hub-icon"><Plus size={22}/></span><span><b>Create team</b><small>Build a new squad and invite players</small></span><ArrowRight size={18}/></button>
              <button className={'team-hub-tile '+(teamView==='teams'?'active':'')} onClick={()=>setTeamView('teams')}><span className="team-hub-icon"><Users size={22}/></span><span><b>Teams created</b><small>{squads.length} team{squads.length===1?'':'s'} in your account</small></span><ArrowRight size={18}/></button>
              <button className={'team-hub-tile '+(teamView==='latest'?'active':'')} onClick={()=>setTeamView('latest')}><span className="team-hub-icon"><CalendarDays size={22}/></span><span><b>Latest registered</b><small>Upcoming matches for your registered events</small></span><ArrowRight size={18}/></button>
            </div>
            {playerProfile&&<section className="panel team-join-panel"><div className="team-schedule-head"><h4><Users size={16}/> Join a team</h4><span>CAID INVITE</span></div><p className="muted">Enter your captain’s permanent CAID. Your signed-in player profile will be added to the roster.</p><label>Your game UID<input value={joinGameUid} onChange={e=>setJoinGameUid(e.target.value.replace(/\D/g,''))} inputMode="numeric" placeholder="5–20 digit in-game UID" maxLength={20}/></label><label>Captain CAID<input value={captainCaid} onChange={e=>setCaptainCaid(e.target.value.toUpperCase())} placeholder="CAID-XXXXXXXX" autoComplete="off"/></label><button className="primary" onClick={()=>void joinSquadByCaid()}>Join team using CAID <ArrowRight size={15}/></button></section>}
            {teamView==='overview'&&<section className="dream-team-banner"><div className="dream-team-copy"><span className="dream-team-kicker"><Swords size={14}/> YOUR SQUAD. YOUR LEGACY.</span><h2>CREATE THE <em>DREAM TEAM</em></h2><p>Create a team from your player account, invite your friends and compete together.</p><button className="primary dream-team-button" onClick={()=>{if(!playerProfile){setAccountMode('login');setShowAccount(true);}else setShowCreateSquad(true);}}><Users size={16}/> Create your team <ArrowRight size={16}/></button></div><div className="dream-team-art" aria-hidden="true"><div className="dream-orbit orbit-a"/><div className="dream-orbit orbit-b"/><div className="dream-emblem"><Trophy size={54}/></div><span className="dream-art-label">BUILT TO COMPETE</span></div></section>}
            {teamView==='teams'&&<section className="team-view-panel"><div className="team-schedule-head"><h3><Users size={17}/> Teams created</h3><span>{squads.length} TEAMS</span></div>{loading?<div className="team-empty">Loading your teams…</div>:squads.length===0?<div className="panel team-empty"><Users size={28}/><h3>No team created yet</h3><p>Create your first squad to see it listed here.</p><button className="primary" onClick={()=>setShowCreateSquad(true)}>Create team</button></div>:<div className="team-created-grid">{squads.map(squad=><button className="team-created-card" key={squad.id} onClick={()=>{setTeamView('teams');setTeamDetailSquadId(squad.id);}}><span className="team-created-logo">{squad.logo?<img src={squad.logo} alt=""/>:<ShieldCheck size={25}/>}</span><span className="team-created-info"><b>{squad.name}</b><small>{squad.roster.length}/5 players · {squad.role==='Captain'?'Captain':'Member'}</small><small>Created {new Date(squad.createdAt).toLocaleDateString()}</small></span><ChevronRight size={19}/></button>)}</div>}</section>}
            {teamView==='latest'&&<section className="team-view-panel"><div className="team-schedule-head"><h3><CalendarDays size={17}/> Latest registered · Upcoming matches</h3><span>REGISTERED EVENTS ONLY</span></div>{(()=>{const registrations=squads.flatMap(squad=>teams.filter(team=>team.squadId===squad.id).map(team=>({squad,team,event:events.find(item=>item.id===team.eventId)}))).filter(item=>item.event&&item.event.status!=='Completed').map(item=>({...item,upcoming:(item.event?.matchSchedule||[]).filter(slot=>new Date(slot.startsAt).getTime()>=Date.now()&&slot.status!=='Cancelled').sort((a,b)=>new Date(a.startsAt).getTime()-new Date(b.startsAt).getTime())})).filter(item=>item.upcoming.length>0||!(item.event?.matchSchedule||[]).length).sort((a,b)=>new Date(b.team.createdAt||'').getTime()-new Date(a.team.createdAt||'').getTime());return registrations.length===0?<div className="team-empty"><CalendarDays size={27}/><h3>No upcoming registered matches</h3><p>Only events your team has registered for will appear here. Upcoming match details will show when the organiser publishes the schedule.</p></div>:<div className="latest-registration-list">{registrations.map(({squad,team,event,upcoming})=><article className="latest-registration-card" key={team.id}><div className="latest-registration-top"><div><small>{squad.name} · {event?.type} · {event?.game}</small><h4>{event?.name}</h4><p>{team.group||'Open group'} · Slot {team.slot}</p></div><span className="status">REGISTERED</span></div>{upcoming.length===0?<div className="schedule-empty">Registration confirmed. The organiser has not published upcoming match times yet.</div>:<div className="latest-match-list">{upcoming.slice(0,3).map(slot=><div className="latest-match-row" key={slot.id}><span><b>Match {slot.match}</b><small>{new Date(slot.startsAt).toLocaleString()}</small></span><em className={'schedule-status '+slot.status.toLowerCase()}>{slot.status}</em></div>)}</div>}</article>)}</div>})()}</section>}
          </>:<section className="team-detail-page">
            {(()=>{const squad=squads.find(item=>item.id===teamDetailSquadId);if(!squad)return <div className="team-empty"><p>Team not found.</p><button className="outline" onClick={()=>{setTeamDetailSquadId('');setTeamView('teams');}}>Back to teams</button></div>;const registrations=teams.filter(team=>team.squadId===squad.id).map(team=>({team,event:events.find(item=>item.id===team.eventId)})).filter(item=>!!item.event).sort((a,b)=>new Date(b.team.createdAt||'').getTime()-new Date(a.team.createdAt||'').getTime());const archived=teamHistory.filter(item=>item.teamName.trim().toLowerCase()===squad.name.trim().toLowerCase());return <><div className="team-detail-toolbar"><button className="outline" onClick={()=>setTeamDetailSquadId('')}><ArrowLeft size={15}/> Back to teams</button><span className="eyebrow">TEAM PROFILE · HISTORY & REGISTRATIONS</span></div><article className="panel team-detail-identity"><div className="team-title-identity">{squad.logo?<img className="team-logo" src={squad.logo} alt={squad.name+' logo'}/>:<div className="team-logo team-logo-placeholder"><ShieldCheck size={24}/></div>}<div><div className="eyebrow">CLUTCH ARENA TEAM</div><h2>{squad.name}</h2><p>{squad.role==='Captain'?'Team captain':'Team member'} · Created {new Date(squad.createdAt).toLocaleDateString()}</p></div></div><div className="team-dashboard-actions">{squad.role==='Captain'&&<button className="outline tiny" onClick={()=>void createTeamInvite(squad)}>New invite</button>}<button className="outline tiny" disabled={!squadCodes[squad.id]} onClick={()=>{void navigator.clipboard?.writeText(squadCodes[squad.id]);flash('Team invite code copied.');}}><Copy size={13}/> Copy invite</button>{squad.role==='Captain'?<button className="outline tiny danger-action" onClick={()=>void deleteSquad(squad)}>Delete team</button>:<button className="outline tiny danger-action" onClick={()=>void leaveSquad(squad)}>Leave team</button>}</div></article><section className="panel team-detail-section"><div className="team-schedule-head"><h3><Users size={17}/> Team roster</h3><span>{squad.roster.length}/5 PLAYERS</span></div><div className="team-roster team-roster-simple">{squad.roster.map((player,index)=><div className="team-player-row" key={index}><span className="player-number">{index+1}</span><div><b>{player.name}</b><small>{index===0?'CAPTAIN':'PLAYER '+(index+1)} · UID {player.uid||'NOT SET'}</small></div></div>)}</div></section><section className="panel team-detail-section"><div className="team-schedule-head"><h3><History size={17}/> Team history</h3><span>{archived.length+registrations.length} RECORDS</span></div>{archived.length===0&&registrations.length===0?<div className="schedule-empty">No event history yet. Once this team registers and completes events, its history will appear here.</div>:<div className="team-history-list">{archived.map(item=><article className="team-history-record" key={item.id}><div><b>{item.eventName}</b><small>{item.game} · {item.type} · Completed {new Date(item.completedAt).toLocaleDateString()}</small><small>{item.group||'Open group'} · Slot {item.slot}</small></div><div className="team-history-stats"><span>{item.totalPoints} <small>PTS</small></span><span>{item.kills} <small>KILLS</small></span><span>{item.booyahs} <small>WINS</small></span></div></article>)}{registrations.map(({team,event})=><article className="team-history-record" key={team.id}><div><b>{event!.name}</b><small>{event!.game} · {event!.type} · {event!.status}</small><small>{team.group||'Open group'} · Slot {team.slot} · Registered {team.createdAt?new Date(team.createdAt).toLocaleDateString():'Date unavailable'}</small></div><span className="status">{event!.status==='Completed'?'COMPLETED':'REGISTERED'}</span></article>)}</div>}</section><section className="panel team-detail-section"><div className="team-schedule-head"><h3><CalendarDays size={17}/> Event registrations & match schedules</h3><span>{registrations.length} EVENTS</span></div>{registrations.length===0?<div className="schedule-empty">This team has not registered for an event yet.</div>:registrations.map(({team,event})=><article className="team-registration-detail" key={team.id}><div className="latest-registration-top"><div><small>{event!.game} · {event!.type}</small><h4>{event!.name}</h4><p>{team.group||'Open group'} · Slot {team.slot} · {event!.status}</p></div><span className="status">{event!.status==='Completed'?'COMPLETED':'REGISTERED'}</span></div>{(event!.matchSchedule||[]).length===0?<div className="schedule-empty">Match schedule has not been published yet.</div>:<div className="latest-match-list">{(event!.matchSchedule||[]).filter(slot=>!team.group||slot.group===team.group||slot.group==='All groups').map(slot=><div className="latest-match-row" key={slot.id}><span><b>Match {slot.match}</b><small>{new Date(slot.startsAt).toLocaleString()}</small></span><em className={'schedule-status '+slot.status.toLowerCase()}>{slot.status}</em></div>)}</div>}</article>)}</section></>})()}
          </section>}
        </section>}
        {false&&tab==='Team'&&<section className="team-portal"><div className="team-portal-head"><div><div className="eyebrow">PLAYER AREA</div><h2>My team dashboard</h2><p>Your registered events, match schedule and private room access in one place.</p></div><button className="outline" onClick={importTeamLink}>Import team link</button></div>{Object.keys(teamTokens).length===0?<div className="panel team-empty"><Trophy/><b>No team linked on this device</b><p>Register a squad or import the private team access link saved after registration.</p><button className="primary" onClick={()=>setTab('Discover')}>Find an event</button></div>:Object.entries(teamTokens).map(([teamId,accessToken])=>{const team=teams.find(t=>t.id===teamId);const event=events.find(e=>e.id===team?.eventId);const slots=(event?.matchSchedule||[]).filter(slot=>slot.group===(team?.group||'All teams')).sort((a,b)=>new Date(a.startsAt).getTime()-new Date(b.startsAt).getTime());return <article className="panel team-card" key={teamId}><div className="team-card-top"><span className="game-icon">{event?.game==='Free Fire India'?'FFI':'FFM'}</span><div><div className="eyebrow">{event?.type||'REGISTERED EVENT'} · {event?.game||''}</div><h3>{team?.name||'Team access linked'}</h3><p>{event?.name||'Open this event to refresh your team details'} {team?.group?'· '+team.group:''} {team?'· Lobby Slot '+team.slot:''}</p></div><span className="status">{team?'REGISTERED':'LINKED'}</span></div>{team&&<><div className="team-performance"><div><small>MATCHES PLAYED</small><b>{team.results.filter(result=>result.confirmed).length}/{event?.matches||0}</b></div><div><small>ELIMINATIONS</small><b>{team.results.filter(result=>result.confirmed).reduce((sum,result)=>sum+result.kills,0)}</b></div><div><small>TOTAL POINTS</small><b>{team.results.filter(result=>result.confirmed).reduce((sum,result)=>sum+score(result),0)}</b></div><div><small>BOOYAHS</small><b>{team.results.filter(result=>result.confirmed&&result.placement===1).length}</b></div></div><div className="team-roster">{team.roster.map((p,i)=><span key={i}>{p.name}<small>{i===0?'CAPTAIN':'PLAYER '+(i+1)}</small></span>)}</div><div className="team-schedule-head"><h4><CalendarDays size={16}/> Your match schedule</h4><span>{slots.length} MATCHES</span></div>{slots.length?slots.map(slot=><div className="team-match" key={slot.id}><div><b>Match {slot.match} · {slot.group}</b><small>{new Date(slot.startsAt).toLocaleString()}</small></div><span className={'schedule-status '+slot.status.toLowerCase()}>{slot.status}</span></div>):<div className="schedule-empty">Your manager has not published the match timetable yet. It will appear here after registration closes and the schedule is generated.</div>}<div className="team-room-area"><div><b><ShieldCheck size={16}/> Match room access</b><small>{event?.roomPublished?`Room ID and password unlock exactly 10 minutes before each scheduled match.`:'The manager has not published room details yet. Your match schedule remains available above.'}</small></div><button className="primary" disabled={!event?.roomPublished} onClick={()=>{setActiveId(team.eventId);setTeamPortalEvent(team.eventId);void api.post('/api/events/'+encodeURIComponent(team.eventId)+'/room',{teamId,accessToken}).then(r=>setRoom(r.data.room)).catch((e:any)=>flash(e?.response?.data?.error||'Room details are not available yet.'));}}>Open room details</button></div></>}</article>})}</section>}{tab!=='Standings'&&tab!=='Manage'&&active&&(active.matchSchedule||[]).length>0&&<section className="panel schedule-public"><div className="panel-head"><h3><CalendarDays size={17}/> Group match schedule</h3><span>{active.matchSchedule!.length} MATCH SLOTS</span></div><div className="published-schedule">{[...active.matchSchedule!].sort((a,b)=>new Date(a.startsAt).getTime()-new Date(b.startsAt).getTime()).map(slot=><div key={slot.id}><b>{slot.label}</b><small>{slot.group} · {new Date(slot.startsAt).toLocaleString()}</small><span className={'schedule-status '+slot.status.toLowerCase()}>{slot.status}</span>{slot.status==='Delayed'||slot.status==='Cancelled'?<small>Teams remain registered. Check the updated time after the manager reschedules.</small>:null}</div>)}</div></section>}
        {tab==='Profile'&&<section className="profile-page"><div className="team-portal-head"><div><div className="eyebrow">YOUR CLUTCHARENA ACCOUNT</div><h2>Player profile</h2><p>Manage your sign-in and player identity.</p></div></div>{playerProfile?<section className="panel player-profile-card"><div className="team-dashboard-title"><div><div className="eyebrow">SIGNED-IN PLAYER</div><h3>{playerProfile.displayName||playerProfile.username}</h3><p>@{playerProfile.username}</p></div><span className="status">SIGNED IN</span></div><div className="profile-details-grid"><div><small>USERNAME</small><b>{playerProfile.username}</b></div><div><small>DISPLAY NAME</small><b>{playerProfile.displayName||'Not set'}</b></div><div><small>CLUTCH ARENA ID (CAID)</small><b className="caid-value">{playerProfile.caid||'Updating profile…'}</b></div><div><small>IN-GAME UID</small><b>{playerProfile.uid||'Not added (optional)'}</b></div></div><div className="player-profile-actions"><button className="primary tiny" disabled={!playerProfile.caid} onClick={()=>void copy(playerProfile.caid)}><Copy size={13}/> Copy CAID</button><small>Your permanent CAID identifies your player account. Share it with a team captain to join their team, or use your signed-in profile for solo event registration.</small><button className="outline tiny" onClick={signOutPlayer}>Sign out</button></div><button className="outline" onClick={()=>{setTeamDetailSquadId('');setTeamView('overview');navigateTab('Team');}}>Open my team dashboard</button></section>:<section className="panel profile-guest-card"><h3>Sign in to your player account</h3><p>Create a profile to create a team, join a team and register for solo events. You can browse events and standings without an account.</p><div className="profile-guest-actions"><button className="primary" onClick={()=>{setAccountMode('login');setShowAccount(true);}}>Sign in</button><button className="outline" onClick={()=>{setAccountMode('register');setShowAccount(true);}}>Create account</button></div></section>}</section>}{tab==='Reports'&&<section className="panel"><div className="panel-head"><h3><Trophy size={17}/> Hosted event reports</h3><span>{eventReports.length} REPORTS</span></div>{eventReports.length===0?<div className="empty">No final event reports yet. A report will appear here 10 days after a hosted event is completed.</div>:eventReports.map((report:any)=><article className="event-report report-print-area" key={report.id}><div className="panel-head"><div><h3>{report.eventName}</h3><small>Final points table · Completed {new Date(report.completedAt).toLocaleDateString()}</small></div><button className="primary tiny" onClick={()=>window.print()}><Download size={14}/> Print / Save PDF</button></div><div className="table-scroll"><table><thead><tr><th>RANK</th><th>TEAM</th><th>CAPTAIN</th><th>KILLS</th><th>BOOYAHS</th><th>POINTS</th></tr></thead><tbody>{(report.standings||[]).map((row:any,i:number)=><tr key={row.teamName+'-'+i}><td>{i+1}</td><td>{row.teamName}</td><td>{row.captain}</td><td>{row.kills}</td><td>{row.booyahs}</td><td className="points">{row.totalPoints}</td></tr>)}</tbody></table></div></article>)}</section>}
        {tab==='Standings'&&active&&<section className="panel standings-panel"><div className="panel-head"><h3><BarChart3 size={17}/> Match-wise points table</h3><span>{activeTeams.length} TEAMS</span></div><label className="match-picker">Select match <select value={selectedMatch} onChange={e=>setSelectedMatch(Number(e.target.value))}>{Array.from({length:active.matches},(_,i)=><option value={i} key={i}>Match {i+1}</option>)}</select></label><div className="table-scroll"><table><thead><tr><th>RANK</th><th>TEAM / SQUAD</th><th>PLACEMENT</th><th>KILLS</th><th>MATCH POINTS</th></tr></thead><tbody>{matchSorted.map((t,i)=><tr key={t.id}><td><span className={'rank r'+i}>{i+1}</span></td><td><b>{t.name}</b><small>Slot {t.slot}{t.group?` · ${t.group}`:''} · {t.captain}</small></td><td>{t.result.confirmed?t.result.placement:'Pending'}</td><td>{t.result.confirmed?t.result.kills:'—'}</td><td className="points">{t.result.confirmed?t.matchPoints:'—'}</td></tr>)}</tbody></table>{matchSorted.length===0&&<div className="empty">No teams registered yet.</div>}</div><div className="panel-head overall-head"><h3><Trophy size={17}/> Overall points table</h3><button className="outline tiny" onClick={()=>void exportOverallStandings()}><Download size={13}/> Download standings photo</button></div><div className="table-scroll"><table><thead><tr><th>RANK</th><th>TEAM / SQUAD</th><th>BOOYAHS</th><th>KILLS</th><th>TOTAL POINTS</th><th>TEAM ACCESS</th></tr></thead><tbody>{sorted.map((t,i)=><tr key={t.id}><td><span className={'rank r'+i}>{i+1}</span></td><td><b>{t.name}</b><small>Slot {t.slot}{t.group?` · ${t.group}`:''} · {t.captain}</small></td><td>{t.booyahs}</td><td>{t.kills}</td><td className="points">{t.total}</td><td>{teamTokens[t.id]?<button className="outline tiny" onClick={()=>void openRoom(t)}>Room info</button>:<span className="muted">Registered</span>}</td></tr>)}</tbody></table></div><p className="fine">Fixed placement table: 12, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 0. Elimination points: {active.eliminationPointsPerKill??1} per kill. Scoring preset: {active.scoringMode==='custom'?'Custom':'FFWS-style'}.</p></section>}
        {room&&<div className="room-card"><b><ShieldCheck size={16}/> Your match room details</b>{room.schedule.map(slot=><span key={slot.id}>Match {slot.match} · {new Date(slot.startsAt).toLocaleString()}</span>)}<span>Room ID: {room.roomId}</span><span>Password: {room.roomPassword}</span><button className="outline tiny" onClick={()=>setRoom(null)}>Close</button></div>}
      </section>
      <section className="promo"><div><div className="eyebrow">YOUR COMMUNITY. YOUR COMPETITION.</div><h2>Ready to host the next big scrim?</h2><p>Create an event page, open team registrations and publish the results for your whole community.</p></div><button className="primary big" onClick={()=>setShowCreate(true)}>Start hosting <ArrowRight size={17}/></button></section>
      
    </main>
    <footer><span>CLUTCHARENA</span><span>Independent community platform · Not affiliated with Garena</span><span>Play fair. Compete hard.</span></footer>
    {showAccount&&<div className="modal-bg" onClick={()=>setShowAccount(false)}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="account-dialog-title" tabIndex={-1} onClick={e=>e.stopPropagation()}><div className="modal-head"><div><div className="eyebrow">PLAYER IDENTITY</div><h2 id="account-dialog-title">{accountMode==='register'?'Create your profile':'Player sign in'}</h2></div><button className="close" onClick={()=>setShowAccount(false)}><X/></button></div><div className="choice"><button className={accountMode==='login'?'chosen':''} onClick={()=>setAccountMode('login')}>Sign in</button><button className={accountMode==='register'?'chosen':''} onClick={()=>setAccountMode('register')}>Create account</button></div><label>Username<input value={accountUsername} onChange={e=>setAccountUsername(e.target.value)} placeholder="4–20 letters, numbers or _" autoComplete="username"/></label>{accountMode==='register'&&<><label>Player display name<input value={accountDisplayName} onChange={e=>setAccountDisplayName(e.target.value)} placeholder="Your in-game name" maxLength={30}/></label><p className="muted">In-game UID is optional. You can add it later if a specific event requires it.</p></>}<label>Password<input type="password" value={accountPassword} onChange={e=>setAccountPassword(e.target.value)} placeholder={accountMode==='register'?'At least 10 characters':'Your password'} autoComplete={accountMode==='register'?'new-password':'current-password'}/></label><div className="modal-note"><ShieldCheck size={16}/> Your password is stored as a secure hash. ClutchArena does not ask for your email or real-world identity. Keep your password private.</div><button className="primary full" onClick={()=>void submitAccount()}>{accountMode==='register'?'Create player profile':'Sign in'} <ArrowRight size={16}/></button>{playerProfile&&<button className="outline full" onClick={signOutPlayer}>Sign out of {playerProfile.username}</button>}</div></div>}
    {showCreate&&<div className="modal-bg" onClick={()=>setShowCreate(false)}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="event-dialog-title" tabIndex={-1} onClick={e=>e.stopPropagation()}><div className="modal-head"><div><div className="eyebrow">CREATE A COMPETITION</div><h2 id="event-dialog-title">Host your event</h2></div><button className="close" onClick={()=>setShowCreate(false)}><X/></button></div><label>Event name<input value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Friday Night Pro Scrims"/></label><label>Game<select value={game} onChange={e=>setGame(e.target.value as Game)}><option>Free Fire India</option><option>Free Fire MAX</option></select></label><label>Competition format<select value={format} onChange={e=>{const next=e.target.value as 'Solo'|'Squad';setFormat(next);if(next==='Solo')setMode('Battle Royale');}}><option value="Squad">Squad (4–5 players)</option><option value="Solo">Solo (individual players)</option></select></label><label>Event type<div className="choice"><button className={type==='Scrim'?'chosen':''} onClick={()=>setType('Scrim')}><Swords/> Scrim</button><button className={type==='Tournament'?'chosen':''} onClick={()=>setType('Tournament')}><Trophy/> Tournament</button></div></label><div className="modal-note"><ShieldCheck size={16}/> All ClutchArena tournaments and scrims are free to join. No entry fees or cash-prize tracking.</div><label>Mode<select value={mode} onChange={e=>setMode(e.target.value)}><option>Battle Royale</option>{format==='Squad'&&<option>Clash Squad</option>}</select></label><label>Number of matches<input type="number" min="1" max="30" value={matches} onChange={e=>setMatches(Math.max(1,Math.min(30,Number(e.target.value))))}/></label>{type==='Tournament'?<label>Number of groups (12 {format==='Solo'?'players':'squads'} per group)<input type="number" min="1" max="26" value={groups} onChange={e=>setGroups(Math.max(1,Math.min(26,Number(e.target.value))))}/><small className="muted">Maximum registrations: {groups*12} {format==='Solo'?'players':'squads'}. Group assignment is automatic.</small></label>:<label>{format==='Solo'?'Player registration limit':'Team registration limit'}<input type="number" min="0" max="10000" value={teamLimit} onChange={e=>setTeamLimit(Math.max(0,Math.min(10000,Number(e.target.value))))}/><small className="muted">Enter 0 for no {format==='Solo'?'player':'squad'} limit.</small></label>}<div className="modal-note scoring-official-note"><ShieldCheck size={16}/> Official Free Fire scoring is automatic: 1 point per elimination and fixed placement points (1st–12th): 12, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0, 0. No custom scoring options.</div><div className="modal-note"><ShieldCheck size={16}/> A private organizer link will be generated. Save it securely; no email account or manager PIN is needed.</div><button className="primary full" onClick={()=>void createEvent()}>Publish event <ArrowRight size={16}/></button></div></div>}
    {showCreateSquad&&<div className="modal-bg" onClick={()=>setShowCreateSquad(false)}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="create-team-dialog-title" tabIndex={-1} onClick={e=>e.stopPropagation()}><div className="modal-head"><div><div className="eyebrow">PLAYER-OWNED TEAM</div><h2 id="create-team-dialog-title">Create your team</h2></div><button className="close" onClick={()=>setShowCreateSquad(false)}><X/></button></div><div className="modal-note"><ShieldCheck size={16}/> Your signed-in player profile becomes the captain. Players can join by entering the captain’s CAID.</div><label>Team name<input value={squadName} onChange={e=>setSquadName(e.target.value)} placeholder="Your squad name" maxLength={40}/></label><label>Captain game UID<input value={squadGameUid} onChange={e=>setSquadGameUid(e.target.value.replace(/\D/g,''))} inputMode="numeric" placeholder="5–20 digit in-game UID" maxLength={20}/></label><label>Team logo (optional)<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const file=e.target.files?.[0];if(!file)return;if(file.size>180000){flash('Choose a logo under 180 KB.');e.currentTarget.value='';return;}const reader=new FileReader();reader.onload=()=>setSquadLogo(String(reader.result||''));reader.readAsDataURL(file);}}/></label>{squadLogo&&<div className="team-logo-preview"><img src={squadLogo} alt="Team logo preview"/><button className="outline tiny" onClick={()=>setSquadLogo('')}>Remove logo</button></div>}<button className="primary full" onClick={()=>void createSquad()}>Create team <ArrowRight size={16}/></button><div className="divider-label">OR JOIN AN EXISTING TEAM</div><label>Your game UID<input value={joinGameUid} onChange={e=>setJoinGameUid(e.target.value.replace(/\D/g,''))} inputMode="numeric" placeholder="5–20 digit in-game UID" maxLength={20}/></label><label>Team captain CAID<input value={captainCaid} onChange={e=>setCaptainCaid(e.target.value.toUpperCase())} placeholder="CAID-XXXXXXXX" autoComplete="off"/></label><button className="outline full" onClick={()=>void joinSquadByCaid()}>Join team using CAID <ArrowRight size={16}/></button></div></div>}{showTeamCode&&<div className="modal-bg" onClick={()=>setShowTeamCode(false)}><div className="modal team-code-modal" role="dialog" aria-modal="true" aria-labelledby="team-code-dialog-title" tabIndex={-1} onClick={e=>e.stopPropagation()}><div className="modal-head"><div><div className="eyebrow">TEAM CREATED SUCCESSFULLY</div><h2 id="team-code-dialog-title">Your team code</h2></div><button className="close" onClick={()=>setShowTeamCode(false)}><X/></button></div><p className="muted">Share this invite code with teammates. They must sign in to their own ClutchArena player accounts. Each code can be used once; the captain can generate another invite.</p><div className="generated-team-code">{createdTeamCode}</div><button className="primary full" onClick={()=>{void navigator.clipboard?.writeText(createdTeamCode);flash('Team code copied. Save it somewhere safe.');}}><Copy size={15}/> Copy team code</button><button className="outline full" onClick={()=>setShowTeamCode(false)}>Done</button></div></div>}{showJoin&&<div className="modal-bg" onClick={()=>setShowJoin(false)}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="registration-dialog-title" tabIndex={-1} onClick={e=>e.stopPropagation()}><div className="modal-head"><div><div className="eyebrow">TEAM REGISTRATION</div><h2 id="registration-dialog-title">Register your squad</h2></div><button className="close" onClick={()=>setShowJoin(false)}><X/></button></div><p className="muted">Choose one of your teams for: {active?.name}</p>{!playerProfile?<><div className="modal-note">Sign in to your player account to register a team.</div><button className="primary full" onClick={()=>{setShowJoin(false);setAccountMode("login");setShowAccount(true);}}>Sign in to continue</button></>:<><label>Your team<select value={registrationSquadId} onChange={e=>setRegistrationSquadId(e.target.value)}><option value="">Select a team</option>{squads.filter(s=>s.role==="Captain").map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>{squads.filter(s=>s.id===registrationSquadId).map(s=><div className="modal-note" key={s.id}><ShieldCheck size={16}/> {s.name}: {s.roster.length}/5 players. {s.roster.length<4?"Add at least four players before registration.":"Roster ready for validation."}</div>)}</>}<div className="modal-note">Only the team captain can register the squad. Player UIDs must be unique in this event. A team can register only once per event.</div><button className="primary full" disabled={!registrationSquadId||!playerProfile} onClick={()=>void registerTeam()}>Submit team registration <ArrowRight size={16}/></button></div></div>}
  </div>;
}
