import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { API_BASE_URL } from '../../config/runtime';

type Totals = { reports:number; resolved:number; tasks:number; completed:number; escalated:number };
export function PublicKPIDashboard() {
  const { wardSlug } = useParams();
  const district = wardSlug && wardSlug !== 'live' ? wardSlug : '';
  const [data,setData] = useState<Totals>();
  const [error,setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setData(undefined);
    async function refresh() {
      try {
        const response = await fetch(API_BASE_URL+'/map/impact?district='+encodeURIComponent(district), {signal:controller.signal});
        const result = await response.json();
        if (!response.ok || !result.success) throw Error();
        if (!controller.signal.aborted) { setData(result.data); setError(false); }
      } catch { if (!controller.signal.aborted) setError(true); }
    }
    void refresh();
    const timer = window.setInterval(refresh, 120000);
    return () => {controller.abort(); window.clearInterval(timer)};
  }, [district]);
  return <main style={{maxWidth:1020,margin:'8vh auto',padding:'2rem'}}>
    <a style={{color:'inherit'}} href="/">← SevaSetu</a>
    <h1 style={{marginBlock:24,textTransform:'capitalize'}}>{district.replace(/-/g,' ') || 'Community'} impact</h1>
    <p>Public totals from up to 500 recent reports and 500 sampled tasks. Private cases are excluded. Refreshes every two minutes.</p>
    {error ? <p role="alert">Update unavailable. Earlier totals may be out of date.</p> : !data && <p>Loading totals…</p>}
    {data && <section style={{display:'grid',gap:16,marginBlock:32,gridTemplateColumns:'repeat(auto-fit,minmax(175px,1fr))'}}>
      {Object.entries(data).map(([name,count])=><div key={name} style={{padding:22,borderRadius:18,border:'1px solid #78968c',textTransform:'capitalize'}}>{name}<strong style={{display:'block',fontSize:35}}>{count}</strong></div>)}
    </section>}
    {district && <a style={{color:'inherit'}} href="/impact/live">All districts</a>}
  </main>;
}
export default PublicKPIDashboard;
