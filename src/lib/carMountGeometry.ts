// Coordinates are percentages in the same square source canvas as the car.
export type CarMountAnchor=readonly [number,number,number,number,number];
export const CAR_VIEW_WIDTH=1000;
export const CAR_VIEW_HEIGHT=700;
const PLATE_WIDTH=460;
const PLATE_HEIGHT=111;

export function validCarMount(anchor:CarMountAnchor|undefined):anchor is CarMountAnchor {
 if(!Array.isArray(anchor)||anchor.length!==5||!anchor.every(Number.isFinite))return false;
 const [center,x,y,width,angle]=anchor;
 if(center<0||center>100||width<=0||width>50||Math.abs(angle)>45)return false;
 const radians=angle*Math.PI/180;
 const halfWidth=width/2;
 const halfHeight=halfWidth*PLATE_HEIGHT/PLATE_WIDTH;
 const dx=Math.abs(Math.cos(radians))*halfWidth+Math.abs(Math.sin(radians))*halfHeight;
 const dy=Math.abs(Math.sin(radians))*halfWidth+Math.abs(Math.cos(radians))*halfHeight;
 return x-dx>=0&&x+dx<=100&&y-dy>=center-35&&y+dy<=center+35;
}

export function carMountGeometry(anchor:CarMountAnchor|undefined){
 // Unknown or invalid coordinates must never put a number in an arbitrary location.
 if(!validCarMount(anchor))return {cropY:150,transform:null};
 const [center,x,y,width,angle]=anchor;
 return {cropY:center*10-CAR_VIEW_HEIGHT/2,transform:`translate(${x*10} ${y*10}) rotate(${angle}) scale(${width*10/PLATE_WIDTH}) translate(-${PLATE_WIDTH/2} -${PLATE_HEIGHT/2})`};
}
