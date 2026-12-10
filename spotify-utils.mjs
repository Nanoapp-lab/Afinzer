export function spotifyTrack(payload) {
  if (!payload?.is_playing || payload.device?.is_private_session === true || payload.currently_playing_type !== 'track') return null;
  const t=payload.item;
  if (!t || t.type!=='track' || t.is_local || typeof t.name!=='string' || !Array.isArray(t.artists)) return null;
  const url=t.external_urls?.spotify;
  if (!/^https:\/\/open\.spotify\.com\/track\/[A-Za-z0-9]+$/.test(url||'')) return null;
  const artist=t.artists.map(a=>typeof a?.name==='string'?a.name:'').filter(Boolean).join(', ');
  if(!artist) return null;
  const art=t.album?.images?.find(i=>/^https:\/\/i\.scdn\.co\/image\/[a-fA-F0-9]+$/.test(i?.url||''))?.url || null;
  return {title:t.name.slice(0,300),artist:artist.slice(0,300),url,art};
}
export function validPublishedTrack(t,now=Date.now()){
  return !!(t && typeof t.title==='string' && typeof t.artist==='string' && /^https:\/\/open\.spotify\.com\/track\/[A-Za-z0-9]+$/.test(t.url||'') && Number.isFinite(Date.parse(t.expires_at)) && Date.parse(t.expires_at)>now);
}
export function callbackResult(params,pending,now=Date.now()){
  if(!pending || typeof pending.state!=='string' || !pending.state || params.get('state')!==pending.state || now-pending.created>600000 || now<pending.created) return null;
  const code=params.get('code');
  if(params.has('error') || !code || code.length>2048) return {error:true,state:pending.state};
  return {code,state:pending.state};
}
