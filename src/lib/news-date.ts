/** Publication day in India, independent of the browser/server timezone. */
export function istNewsDay(value: string): string {
  const date=new Date(value);
  if(!Number.isFinite(date.getTime()))return "";
  return new Date(date.getTime()+330*60*1000).toISOString().slice(0,10);
}
