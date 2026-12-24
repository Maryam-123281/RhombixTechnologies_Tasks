// Airports: city,IATA,lat,lon,UTC offset (standard time; daylight saving is ignored).
const PK = `Karachi,KHI,24.91,67.16,5;Lahore,LHE,31.52,74.4,5;Islamabad,ISB,33.55,72.83,5;Peshawar,PEW,33.99,71.51,5;Quetta,UET,30.25,66.94,5;Multan,MUX,30.2,71.42,5;Faisalabad,LYP,31.36,72.99,5;Sialkot,SKT,32.54,74.36,5;Hyderabad,HDD,25.32,68.37,5;Sukkur,SKZ,27.72,68.79,5;Rahim Yar Khan,RYK,28.38,70.28,5;Bahawalpur,BHV,29.35,71.72,5;Dera Ghazi Khan,DEA,29.96,70.49,5;Dera Ismail Khan,DSK,31.91,70.89,5;Gwadar,GWD,25.23,62.33,5;Turbat,TUK,25.99,63.03,5;Panjgur,PJG,26.95,64.13,5;Skardu,KDU,35.34,75.54,5;Gilgit,GIL,35.92,74.33,5;Chitral,CJL,35.89,71.8,5;Muzaffarabad,MFG,34.34,73.51,5`;
const RAW = `
Afghanistan|Kabul,KBL,34.56,69.21,4.5
Albania|Tirana,TIA,41.41,19.72,1
Algeria|Algiers,ALG,36.69,3.22,1
Andorra|Barcelona (for Andorra),BCN,41.3,2.08,1
Angola|Luanda,LAD,-8.86,13.23,1
Antigua and Barbuda|St. John's,ANU,17.14,-61.79,-4
Argentina|Buenos Aires,EZE,-34.82,-58.54,-3
Armenia|Yerevan,EVN,40.15,44.4,4
Australia|Sydney,SYD,-33.95,151.18,10;Melbourne,MEL,-37.67,144.84,10;Perth,PER,-31.94,115.97,8
Austria|Vienna,VIE,48.11,16.57,1
Azerbaijan|Baku,GYD,40.47,50.05,4
Bahamas|Nassau,NAS,25.04,-77.47,-5
Bahrain|Manama,BAH,26.27,50.63,3
Bangladesh|Dhaka,DAC,23.84,90.4,6
Barbados|Bridgetown,BGI,13.07,-59.49,-4
Belarus|Minsk,MSQ,53.88,28.03,3
Belgium|Brussels,BRU,50.9,4.48,1
Belize|Belize City,BZE,17.54,-88.31,-6
Benin|Cotonou,COO,6.36,2.38,1
Bhutan|Paro,PBH,27.41,89.42,6
Bolivia|La Paz,LPB,-16.51,-68.19,-4
Bosnia and Herzegovina|Sarajevo,SJJ,43.82,18.33,1
Botswana|Gaborone,GBE,-24.56,25.92,2
Brazil|São Paulo,GRU,-23.43,-46.47,-3;Rio de Janeiro,GIG,-22.81,-43.25,-3
Brunei|Bandar Seri Begawan,BWN,4.94,114.93,8
Bulgaria|Sofia,SOF,42.7,23.41,2
Burkina Faso|Ouagadougou,OUA,12.35,-1.51,0
Burundi|Bujumbura,BJM,-3.32,29.32,2
Cabo Verde|Praia,RAI,14.94,-23.49,-1
Cambodia|Phnom Penh,PNH,11.55,104.84,7
Cameroon|Douala,DLA,4.01,9.72,1
Canada|Toronto,YYZ,43.68,-79.63,-5;Vancouver,YVR,49.19,-123.18,-8;Montreal,YUL,45.47,-73.74,-5
Central African Republic|Bangui,BGF,4.4,18.52,1
Chad|N'Djamena,NDJ,12.13,15.03,1
Chile|Santiago,SCL,-33.39,-70.79,-4
China|Beijing,PEK,40.08,116.58,8;Shanghai,PVG,31.14,121.81,8;Guangzhou,CAN,23.39,113.3,8;Urumqi,URC,43.91,87.47,8
Colombia|Bogotá,BOG,4.7,-74.15,-5
Comoros|Moroni,HAH,-11.53,43.27,3
Congo (Republic)|Brazzaville,BZV,-4.25,15.25,1
Congo (DR)|Kinshasa,FIH,-4.39,15.44,1
Costa Rica|San José,SJO,9.99,-84.21,-6
Côte d'Ivoire|Abidjan,ABJ,5.26,-3.93,0
Croatia|Zagreb,ZAG,45.74,16.07,1
Cuba|Havana,HAV,22.99,-82.41,-5
Cyprus|Larnaca,LCA,34.88,33.63,2
Czechia|Prague,PRG,50.1,14.26,1
Denmark|Copenhagen,CPH,55.62,12.65,1
Djibouti|Djibouti City,JIB,11.55,43.16,3
Dominica|Roseau,DOM,15.55,-61.3,-4
Dominican Republic|Santo Domingo,SDQ,18.43,-69.67,-4;Punta Cana,PUJ,18.57,-68.36,-4
Ecuador|Quito,UIO,-0.14,-78.49,-5
Egypt|Cairo,CAI,30.12,31.41,2
El Salvador|San Salvador,SAL,13.44,-89.06,-6
Equatorial Guinea|Malabo,SSG,3.76,8.71,1
Eritrea|Asmara,ASM,15.29,38.91,3
Estonia|Tallinn,TLL,59.41,24.83,2
Eswatini|Manzini,SHO,-26.53,31.31,2
Ethiopia|Addis Ababa,ADD,8.98,38.8,3
Fiji|Nadi,NAN,-17.76,177.44,12
Finland|Helsinki,HEL,60.32,24.96,2
France|Paris,CDG,49.01,2.55,1;Nice,NCE,43.66,7.22,1
Gabon|Libreville,LBV,0.46,9.41,1
Gambia|Banjul,BJL,13.34,-16.65,0
Georgia|Tbilisi,TBS,41.67,44.95,4
Germany|Frankfurt,FRA,50.04,8.56,1;Berlin,BER,52.36,13.5,1;Munich,MUC,48.35,11.79,1
Ghana|Accra,ACC,5.61,-0.17,0
Greece|Athens,ATH,37.94,23.95,2
Grenada|St. George's,GND,12.0,-61.79,-4
Guatemala|Guatemala City,GUA,14.58,-90.53,-6
Guinea|Conakry,CKY,9.58,-13.61,0
Guinea-Bissau|Bissau,OXB,11.89,-15.65,0
Guyana|Georgetown,GEO,6.5,-58.25,-4
Haiti|Port-au-Prince,PAP,18.58,-72.29,-5
Honduras|Tegucigalpa,TGU,14.06,-87.22,-6
Hungary|Budapest,BUD,47.44,19.26,1
Iceland|Reykjavík,KEF,63.99,-22.6,0
India|Delhi,DEL,28.56,77.1,5.5;Mumbai,BOM,19.09,72.87,5.5
Indonesia|Jakarta,CGK,-6.13,106.66,7;Bali,DPS,-8.75,115.17,8
Iran|Tehran,IKA,35.42,51.15,3.5
Iraq|Baghdad,BGW,33.26,44.23,3
Ireland|Dublin,DUB,53.43,-6.27,0
Israel|Tel Aviv,TLV,32.01,34.89,2
Italy|Rome,FCO,41.8,12.25,1;Milan,MXP,45.63,8.72,1;Venice,VCE,45.5,12.35,1
Jamaica|Kingston,KIN,17.94,-76.79,-5
Japan|Tokyo,HND,35.55,139.78,9;Osaka,KIX,34.43,135.24,9
Jordan|Amman,AMM,31.72,35.99,3
Kazakhstan|Almaty,ALA,43.35,77.04,5
Kenya|Nairobi,NBO,-1.32,36.93,3
Kiribati|Tarawa,TRW,1.38,173.15,12
Kosovo|Pristina,PRN,42.57,21.04,1
Kuwait|Kuwait City,KWI,29.23,47.97,3
Kyrgyzstan|Bishkek,FRU,43.06,74.48,6
Laos|Vientiane,VTE,17.99,102.56,7
Latvia|Riga,RIX,56.92,23.97,2
Lebanon|Beirut,BEY,33.82,35.49,2
Lesotho|Maseru,MSU,-29.46,27.55,2
Liberia|Monrovia,ROB,6.23,-10.36,0
Libya|Tripoli,MJI,32.9,13.28,2
Liechtenstein|Zurich (for Liechtenstein),ZRH,47.46,8.55,1
Lithuania|Vilnius,VNO,54.63,25.29,2
Luxembourg|Luxembourg City,LUX,49.63,6.2,1
Madagascar|Antananarivo,TNR,-18.8,47.48,3
Malawi|Lilongwe,LLW,-13.79,33.78,2
Malaysia|Kuala Lumpur,KUL,2.75,101.71,8
Maldives|Malé,MLE,4.19,73.53,5
Mali|Bamako,BKO,12.53,-7.95,0
Malta|Valletta,MLA,35.86,14.48,1
Marshall Islands|Majuro,MAJ,7.06,171.27,12
Mauritania|Nouakchott,NKC,18.1,-15.95,0
Mauritius|Port Louis,MRU,-20.43,57.68,4
Mexico|Mexico City,MEX,19.44,-99.07,-6;Cancún,CUN,21.04,-86.87,-5
Micronesia|Pohnpei,PNI,6.98,158.21,11
Moldova|Chișinău,KIV,46.93,28.93,2
Monaco|Nice (for Monaco),NCE,43.66,7.22,1
Mongolia|Ulaanbaatar,UBN,47.84,106.77,8
Montenegro|Podgorica,TGD,42.36,19.25,1
Morocco|Casablanca,CMN,33.37,-7.59,1
Mozambique|Maputo,MPM,-25.92,32.57,2
Myanmar|Yangon,RGN,16.91,96.13,6.5
Namibia|Windhoek,WDH,-22.48,17.46,2
Nauru|Nauru,INU,-0.55,166.92,12
Nepal|Kathmandu,KTM,27.7,85.36,5.75
Netherlands|Amsterdam,AMS,52.31,4.76,1
New Zealand|Auckland,AKL,-37.01,174.79,12
Nicaragua|Managua,MGA,12.14,-86.17,-6
Niger|Niamey,NIM,13.48,2.17,1
Nigeria|Lagos,LOS,6.58,3.32,1;Abuja,ABV,9.0,7.26,1
North Korea|Pyongyang,FNJ,39.22,125.67,9
North Macedonia|Skopje,SKP,41.96,21.62,1
Norway|Oslo,OSL,60.19,11.1,1
Oman|Muscat,MCT,23.59,58.28,4
Palau|Koror,ROR,7.37,134.54,9
Palestine|Amman (for Palestine),AMM,31.72,35.99,3
Panama|Panama City,PTY,9.07,-79.38,-5
Papua New Guinea|Port Moresby,POM,-9.44,147.22,10
Paraguay|Asunción,ASU,-25.24,-57.52,-3
Peru|Lima,LIM,-12.02,-77.11,-5
Philippines|Manila,MNL,14.51,121.02,8
Poland|Warsaw,WAW,52.17,20.97,1
Portugal|Lisbon,LIS,38.77,-9.13,0
Qatar|Doha,DOH,25.27,51.61,3
Romania|Bucharest,OTP,44.57,26.08,2
Russia|Moscow,SVO,55.97,37.41,3;Saint Petersburg,LED,59.8,30.26,3
Rwanda|Kigali,KGL,-1.97,30.14,2
Saint Kitts and Nevis|Basseterre,SKB,17.31,-62.72,-4
Saint Lucia|Vieux Fort,UVF,13.73,-60.95,-4
Saint Vincent and the Grenadines|Kingstown,SVD,13.14,-61.2,-4
Samoa|Apia,FGI,-13.83,-172.01,13
San Marino|Rimini (for San Marino),RMI,44.02,12.61,1
São Tomé and Príncipe|São Tomé,TMS,0.38,6.71,0
Saudi Arabia|Jeddah,JED,21.68,39.16,3;Riyadh,RUH,24.96,46.7,3;Madinah,MED,24.55,39.71,3;Dammam,DMM,26.47,49.8,3
Senegal|Dakar,DSS,14.67,-17.07,0
Serbia|Belgrade,BEG,44.82,20.31,1
Seychelles|Mahé,SEZ,-4.67,55.52,4
Sierra Leone|Freetown,FNA,8.62,-13.2,0
Singapore|Singapore,SIN,1.36,103.99,8
Slovakia|Bratislava,BTS,48.17,17.21,1
Slovenia|Ljubljana,LJU,46.22,14.46,1
Solomon Islands|Honiara,HIR,-9.43,160.05,11
Somalia|Mogadishu,MGQ,2.01,45.3,3
South Africa|Johannesburg,JNB,-26.14,28.24,2;Cape Town,CPT,-33.97,18.6,2
South Korea|Seoul,ICN,37.46,126.44,9
South Sudan|Juba,JUB,4.87,31.6,2
Spain|Madrid,MAD,40.47,-3.56,1;Barcelona,BCN,41.3,2.08,1
Sri Lanka|Colombo,CMB,7.18,79.88,5.5
Sudan|Khartoum,KRT,15.59,32.55,2
Suriname|Paramaribo,PBM,5.45,-55.19,-3
Sweden|Stockholm,ARN,59.65,17.92,1
Switzerland|Zurich,ZRH,47.46,8.55,1;Geneva,GVA,46.24,6.11,1
Syria|Damascus,DAM,33.41,36.52,3
Taiwan|Taipei,TPE,25.08,121.23,8
Tajikistan|Dushanbe,DYU,38.54,68.82,5
Tanzania|Dar es Salaam,DAR,-6.88,39.2,3
Thailand|Bangkok,BKK,13.69,100.75,7;Phuket,HKT,8.11,98.32,7
Timor-Leste|Dili,DIL,-8.55,125.52,9
Togo|Lomé,LFW,6.17,1.25,0
Tonga|Nuku'alofa,TBU,-21.24,-175.15,13
Trinidad and Tobago|Port of Spain,POS,10.6,-61.34,-4
Tunisia|Tunis,TUN,36.85,10.23,1
Türkiye|Istanbul,IST,41.26,28.74,3;Ankara,ESB,40.13,32.99,3
Turkmenistan|Ashgabat,ASB,37.99,58.36,5
Tuvalu|Funafuti,FUN,-8.52,179.2,12
Uganda|Entebbe,EBB,0.04,32.44,3
Ukraine|Kyiv,KBP,50.34,30.9,2
United Arab Emirates|Dubai,DXB,25.25,55.36,4;Abu Dhabi,AUH,24.43,54.65,4;Sharjah,SHJ,25.33,55.52,4
United Kingdom|London,LHR,51.47,-0.45,0;Manchester,MAN,53.35,-2.27,0;Birmingham,BHX,52.45,-1.75,0
United States|New York,JFK,40.64,-73.78,-5;Los Angeles,LAX,33.94,-118.41,-8;Chicago,ORD,41.98,-87.9,-6;Houston,IAH,29.98,-95.34,-6;Washington DC,IAD,38.95,-77.46,-5
Uruguay|Montevideo,MVD,-34.84,-56.03,-3
Uzbekistan|Tashkent,TAS,41.26,69.28,5
Vanuatu|Port Vila,VLI,-17.7,168.32,11
Vatican City|Rome (for Vatican City),FCO,41.8,12.25,1
Venezuela|Caracas,CCS,10.6,-66.99,-4
Vietnam|Hanoi,HAN,21.22,105.8,7;Ho Chi Minh City,SGN,10.82,106.65,7
Yemen|Sana'a,SAH,15.48,44.22,3
Zambia|Lusaka,LUN,-15.33,28.45,2
Zimbabwe|Harare,HRE,-17.93,31.09,2`;

const parse = s => s.split(';').map(x => { const [city, code, lat, lon, tz] = x.split(',');
  return { city, code, lat: +lat, lon: +lon, tz: +tz }; });
const PAKISTAN = parse(PK);
const COUNTRIES = RAW.trim().split('\n').map(l => { const [country, rest] = l.split('|'); return { country, airports: parse(rest) }; })
  .sort((a, b) => a.country.localeCompare(b.country));
const AIRPORTS = {};
[...PAKISTAN, ...COUNTRIES.flatMap(c => c.airports)].forEach(a => { AIRPORTS[a.code] = a; });
const PK_CODES = new Set(PAKISTAN.map(a => a.code));
const INTL_CODES = new Set(COUNTRIES.flatMap(c => c.airports.map(a => a.code)));
const HOTEL_CITIES = new Set([...PAKISTAN.map(a => a.city), ...COUNTRIES.flatMap(c => c.airports.map(a => a.city))]);
const strip = a => ({ city: a.city, code: a.code });
const LOCATIONS = { pakistan: PAKISTAN.map(strip), countries: COUNTRIES.map(c => ({ country: c.country, airports: c.airports.map(strip) })) };
module.exports = { AIRPORTS, PK_CODES, INTL_CODES, HOTEL_CITIES, LOCATIONS };
