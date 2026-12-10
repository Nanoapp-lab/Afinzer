// International rooms use the existing geographic room contract (Premium).
// The country/city/language is stored in the existing city field; Android remains compatible.
const codes='AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ');
const names=new Intl.DisplayNames(['pt-BR'],{type:'region'});
export const COUNTRIES=Object.freeze(codes.map(code=>Object.freeze({code,name:names.of(code)||code,flag:String.fromCodePoint(...[...code].map(c=>127397+c.charCodeAt(0)))})).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')));
export const ROOM_LANGUAGES=Object.freeze(['Qualquer idioma','Português','Inglês','Espanhol','Francês','Italiano','Alemão','Japonês','Coreano','Mandarim','Árabe','Hindi','Russo','Turco','Holandês','Polonês','Ucraniano','Grego','Hebraico','Sueco','Norueguês','Dinamarquês','Finlandês','Indonésio','Vietnamita','Tailandês','Outros']);
const byCode=new Map(COUNTRIES.map(c=>[c.code,c]));
export function internationalLocation(code,city='',language='Qualquer idioma'){
 const country=byCode.get(code);
 if(!country||!ROOM_LANGUAGES.includes(language))throw Error('Selecione um país e um idioma válidos.');
 const clean=String(city).trim().replace(/[|\r\n]/g,' ').replace(/\s+/g,' ');
 if(clean.length>40)throw Error('A cidade deve ter até 40 caracteres.');
 const value=['INT:'+code,country.name,clean||'Todo o país',language].join(' | ');
 if(value.length>100)throw Error('Localização muito longa. Abrevie o nome da cidade.');
 return value;
}
export function parseInternationalLocation(value){
 const parts=String(value||'').split(' | ');
 const code=/^INT:([A-Z]{2})$/.exec(parts[0])?.[1],country=byCode.get(code);
 if(!country||parts.length!==4||parts[1]!==country.name||!ROOM_LANGUAGES.includes(parts[3]))return null;
 return {...country,city:parts[2],language:parts[3]};
}
export const internationalRoom=room=>parseInternationalLocation(room?.cidade);
export function countryRoomFilter(code=''){return byCode.has(code)?'like.INT:'+code+' |*':'like.INT:*';}
