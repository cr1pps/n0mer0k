import { LicensePlate, LicensePlateFace, getPlateDisplay } from './LicensePlate';
export { getPlateDisplay } from './LicensePlate';
export function GaragePlate({plate,kind='civilian'}:{plate:string;kind?:string}){
 return <LicensePlate plate={plate} kind={kind} className="n0-garage-license"/>;
}
// Existing exports preserve auction, upgrade and vehicle anchor integrations.
export function CompactPlateFace({plate,kind='civilian'}:{plate:string;kind?:string}){
 return <LicensePlateFace display={getPlateDisplay(plate,kind)}/>;
}
export function CompactGaragePlate({plate,kind='civilian'}:{plate:string;kind?:string}){
 return <LicensePlate plate={plate} kind={kind} className="iu-compact-plate"/>;
}
