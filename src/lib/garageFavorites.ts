type Candidate={id?:number; isVault?:boolean; seasonalEventId?:string|null};

export function canSell(row:Candidate,stars:ReadonlySet<number>){
  return !!row.id && Number.isSafeInteger(row.id) && row.id>0 &&
    !row.isVault && !row.seasonalEventId && !stars.has(row.id);
}

export function readStars(storage:Pick<Storage,'getItem'>,key:string){
  const values:unknown=JSON.parse(storage.getItem(key)??'[]');
  if(!Array.isArray(values)||values.some(id=>!Number.isSafeInteger(id)||id<=0))
    throw new Error('Повреждено избранное');
  return new Set<number>(values);
}
