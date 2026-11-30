import {useState} from "react";
import {useMutation,useQueryClient} from "@tanstack/react-query";
import {patch,USE_MOCK_API} from "@/services/api/client";
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from "@/components/ui/dialog";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {categoryLabel} from "@/lib/category";
import {useSession,canReviewIncident} from "@/lib/auth";
const categories=["weather","flood","agriculture","infrastructure","grievance","health","education","public_safety","governance","other"];
export function AssessmentEditor({id,category,priority,kind="article",departmentId=""}:{id:string;category:string;priority:string;kind?:"article"|"incident";departmentId?:string}){
  const session=useSession();
  const [open,setOpen]=useState(false),[cat,setCat]=useState(category),[level,setLevel]=useState(priority),[note,setNote]=useState("");const qc=useQueryClient();
  const save=useMutation({mutationFn:()=>patch(kind==="article"?`/news/articles/${id}/assessment`:`/incidents/${id}/classification`,{category:cat,priority:level,note}),onSuccess:()=>{setOpen(false);void qc.invalidateQueries();}});
  if(USE_MOCK_API||(kind==="article"?session?.user.role!=="administrator":!canReviewIncident(session?.user,departmentId)))return null;
  return <><Button type="button" size="sm" variant="link" className="h-auto px-0 py-1 text-xs" onClick={()=>{setCat(category);setLevel(priority);setOpen(true);}}>Review category / priority</Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogHeader><DialogTitle>Review category and priority</DialogTitle><DialogDescription>Your correction is recorded with a review note. Incident verification and department assignment remain separate.</DialogDescription></DialogHeader>
      <form className="grid gap-3" onSubmit={e=>{e.preventDefault();save.mutate();}}><label>Category<select className="mt-1 block w-full rounded border bg-background p-2" value={cat} onChange={e=>setCat(e.target.value)}>{categories.map(c=><option key={c} value={c}>{categoryLabel(c)}</option>)}</select></label><label>Priority<select className="mt-1 block w-full rounded border bg-background p-2" value={level} onChange={e=>setLevel(e.target.value)}>{["critical","high","medium","low"].map(p=><option key={p}>{p}</option>)}</select></label><label>Review reason<Input required maxLength={1000} value={note} onChange={e=>setNote(e.target.value)}/></label>{save.error&&<p role="alert" className="text-sm text-destructive">{save.error.message}</p>}<Button disabled={save.isPending}>Save reviewed assessment</Button></form>
    </DialogContent></Dialog></>;
}
