import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { get, patch, USE_MOCK_API } from "@/services/api/client";
import { SectionCard } from "@/components/dp/primitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Incident } from "@/types";
import "leaflet/dist/leaflet.css";
import { useDistrict } from "@/lib/district";
import { useSession,canReviewIncident } from "@/lib/auth";

type Point = { name: string; lat: number; lng: number; precision?: string; providerUrl?: string };
export function IncidentLocationPanel({ incident }: { incident: Incident }) {
  const qc=useQueryClient();const loc=incident.location;
  const session=useSession();const canEdit=canReviewIncident(session?.user,incident.departmentId);
  const {districtId}=useDistrict();const [taluk,setTaluk]=useState("");
  const directory=useQuery({queryKey:["taluks",districtId],queryFn:()=>get<{taluks:string[]}>(`/districts/${districtId}/taluks`),enabled:!USE_MOCK_API});
  const [editing,setEditing]=useState(false),[name,setName]=useState(loc.name),[query,setQuery]=useState(loc.name);
  const [lat,setLat]=useState(String(loc.lat??"")),[lng,setLng]=useState(String(loc.lng??""));
  const [precision,setPrecision]=useState(loc.precision??"area"),[note,setNote]=useState("");
  const [source,setSource]=useState(loc.sourceUrl??loc.evidence?.[0]?.url??""),[confirmed,setConfirmed]=useState(false);
  const [results,setResults]=useState<Point[]>([]);
  const [mode,setMode]=useState<"confirm"|"change">("change");

  const search=useMutation({mutationFn:(selected:string|undefined)=>get<Point[]>(`/incidents/${incident.id}/location/search`,{q:selected||query,taluk:selected||taluk||undefined}),onSuccess:(points,selected)=>{setResults(points);if(selected&&points.length===1)choose(points[0]!);}});
  const save=useMutation({mutationFn:()=>{
    if(!lat.trim()||!lng.trim()||!confirmed)throw new Error("Select a point and confirm it before saving");
    return patch(`/incidents/${incident.id}/location`,{name,lat:Number(lat),lng:Number(lng),precision,note,sourceUrl:source,verified:true,taluk});
  },onSuccess:()=>{setEditing(false);setConfirmed(false);void qc.invalidateQueries();}});
  const choose=(point:Point)=>{setName(point.name);setLat(String(point.lat));setLng(String(point.lng));setPrecision(point.precision==="landmark"?"landmark":"area");setConfirmed(false);};
  const error=search.error??save.error;
  return <SectionCard title="Location">
    <p className="font-medium">{loc.name}</p>
    <p className="mt-1 text-xs text-muted-foreground">{loc.resolved?`${loc.precision??"exact"} · ${loc.verification??"verified"}`:"Location needs confirmation"}</p>
    {loc.message&&<p className="mt-2 text-sm text-muted-foreground">{loc.message}</p>}
    {loc.resolved&&<Link to="/map" search={{incident:incident.id}} className="mt-3 inline-block text-sm font-medium text-teal underline">Show incident spot on map</Link>}
    {!!loc.evidence?.length&&<details className="mt-3 text-sm"><summary>Supporting location reports</summary>{loc.evidence.map(e=><a key={e.articleId} href={e.url} target="_blank" rel="noopener noreferrer" className="mt-2 block underline">{e.name} · {e.articleId}</a>)}</details>}
    {!canEdit&&<p className="mt-3 text-xs text-muted-foreground">Location corrections are made by the assigned department officer. Changes appear in status history.</p>}
    {!USE_MOCK_API&&canEdit&&<div className="mt-3 flex flex-wrap gap-2"><Button size="sm" disabled={!loc.resolved} onClick={()=>{setMode("confirm");setName(loc.name);setLat(String(loc.lat??""));setLng(String(loc.lng??""));setResults([]);setConfirmed(false);setEditing(true);}}>Confirm location</Button><Button size="sm" variant="outline" onClick={()=>{setMode("change");setConfirmed(false);setEditing(true);}}>Change location</Button></div>}
    {editing&&canEdit&&<form className="mt-4 grid gap-3" onSubmit={e=>{e.preventDefault();save.mutate();}}>
      {mode==="change"&&<>
      <label className="text-sm">Search place in this district<Input value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <label className="text-sm">Taluk — select to locate on map<select className="mt-1 block w-full rounded border bg-background p-2" value={taluk} onChange={e=>{const selected=e.target.value;setTaluk(selected);setResults([]);setLat("");setLng("");setConfirmed(false);if(selected){setQuery(selected);search.mutate(selected);}}}><option value="">All taluks in this district</option>{directory.data?.taluks.map(t=><option key={t}>{t}</option>)}</select></label>
      <Button type="button" variant="outline" disabled={search.isPending||!query.trim()} onClick={()=>search.mutate(taluk&&query.trim().toLowerCase()===districtId.replaceAll("-"," ")?taluk:undefined)}>Search places</Button>
      {search.isSuccess&&!results.length&&<p className="text-sm">No district-matched places found. Select the point manually on the map.</p>}
      {results.map((p,index)=><Button type="button" variant="outline" className="h-auto whitespace-normal text-left" key={`${p.lat}/${p.lng}/${index}`} onClick={()=>choose(p)}>{p.name} · {p.lat.toFixed(5)}, {p.lng.toFixed(5)}</Button>)}
      <LocationPicker focusPoints={results} lat={Number(lat)} lng={Number(lng)} hasPoint={!!lat.trim()&&!!lng.trim()} onPick={(a,b)=>{setLat(a.toFixed(6));setLng(b.toFixed(6));setConfirmed(false);}}/>
      <label className="text-sm">Location name<Input required maxLength={200} value={name} onChange={e=>setName(e.target.value)}/></label>
      <div className="grid grid-cols-2 gap-2"><label className="text-sm">Latitude<Input required type="number" min={-90} max={90} step="any" value={lat} onChange={e=>{setLat(e.target.value);setConfirmed(false);}}/></label><label className="text-sm">Longitude<Input required type="number" min={-180} max={180} step="any" value={lng} onChange={e=>{setLng(e.target.value);setConfirmed(false);}}/></label></div>
      <label className="text-sm">Accuracy<select className="mt-1 block w-full rounded border bg-background p-2" value={precision} onChange={e=>{setPrecision(e.target.value as typeof precision);setConfirmed(false);}}><option value="area">Approximate area</option><option value="landmark">Landmark reference / nearby</option><option value="exact">Exact incident spot</option></select></label>
      </>}
      <label className="text-sm">Supporting source URL<Input required type="url" value={source} onChange={e=>setSource(e.target.value)}/></label>
      <label className="text-sm">Verification / correction note<Input required maxLength={1000} value={note} onChange={e=>setNote(e.target.value)}/></label>
      <label className="flex gap-2 text-sm"><input type="checkbox" required checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>I checked this location and its accuracy against the source or field verification.</label>
      <Button disabled={save.isPending||search.isPending}>Save verified location</Button><Button type="button" variant="outline" onClick={()=>{setEditing(false);setConfirmed(false);}}>Cancel</Button>
    </form>}
    {error&&<p role="alert" className="mt-3 text-sm text-destructive">{error.message}</p>}
  </SectionCard>;
}

function LocationPicker({lat,lng,hasPoint,onPick,focusPoints=[]}:{lat:number;lng:number;hasPoint:boolean;onPick:(lat:number,lng:number)=>void;focusPoints?:Point[]}){
  const {district}=useDistrict();const centerLat=district?.geography?.latitude??20.5937,centerLng=district?.geography?.longitude??78.9629;
  const container=useRef<HTMLDivElement>(null);const callback=useRef(onPick);callback.current=onPick;
  useEffect(()=>{let cancelled=false;let map:import("leaflet").Map|undefined;void import("leaflet").then(L=>{if(cancelled||!container.current)return;map=L.map(container.current).setView(hasPoint?[lat,lng]:[centerLat,centerLng],hasPoint?14:9);if(focusPoints.length>1)map.fitBounds(L.latLngBounds(focusPoints.map(p=>[p.lat,p.lng] as [number,number])),{padding:[20,20],maxZoom:14});L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{attribution:'© OpenStreetMap contributors'}).addTo(map);if(hasPoint)L.circleMarker([lat,lng],{radius:8}).addTo(map);map.on("click",e=>callback.current(e.latlng.lat,e.latlng.lng));});return()=>{cancelled=true;map?.remove();};},[lat,lng,hasPoint,centerLat,centerLng,focusPoints]);
  return <div><p className="mb-1 text-xs text-muted-foreground">Click the map to place or move the incident point.</p><div ref={container} className="h-56 rounded border" aria-label="Select incident location on map"/></div>;
}




