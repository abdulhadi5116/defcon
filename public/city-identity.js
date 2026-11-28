import {CITY_COUNTRIES} from './city-countries.js';
function citySlug(name){
 return name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
}
const countries=new Map(Object.entries(CITY_COUNTRIES).map(([name,country])=>[citySlug(name),country]));
export function cityAsset(city){
 const name=city.name==='Washington'?'Washington, D.C.':city.name;
 return './assets/cities/'+citySlug(name)+'.jpg';
}
export function cityCountry(city){
 return ({Dublin:'Ireland',Miami:'United States of America',Washington:'United States of America','Hong Kong':'Hong Kong S.A.R.'})[city.name]||countries.get(citySlug(city.name))||'';
}
