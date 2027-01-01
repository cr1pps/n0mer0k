import type {GarageRow} from './garageFilters';

export type DemandBoard={
  day:string; series:string[]; regions:string[]; ttl:number;
  offers:Record<string,{plate:string;extra:number;total:number;available:boolean}>;
};

export function priceGarage<T extends GarageRow>(rows:T[],board:DemandBoard|null){
  return rows.map(row=>{
    const offer=row.id?board?.offers[row.id]:undefined;
    const current=offer?.plate===row.plate&&!row.seasonalEventId?offer:undefined;
    return {...row,reward:current?.total??row.reward,extra:current?.extra??0,
      saleDay:current?.available?board?.day:undefined};
  });
}
