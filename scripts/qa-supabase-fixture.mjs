// Loopback-only PostgREST fixture for server-rendered map and shuttle browser tests.
// It never accesses Supabase or the network outside localhost.
import { createServer } from "node:http";
import { mapPlaces, inactiveMapPlace } from "./fixtures/map-places.mjs";

const guideFixture = process.env.NF_QA_GHOST_DETAIL === '1';
const bookingFixture = process.env.NF_QA_GHOST_BOOKING === '1';
const guidedFixture = process.env.NF_QA_GHOST_GUIDED === '1';
const tourFunnelFixture = process.env.NF_QA_TOUR_FUNNEL === '1';
const relationFixture = process.env.NF_QA_GHOST_RELATIONS === '1';
// Synthetic test data only; prices and schedules are not live commercial quotes.
const town = { id:'qa-town-sp', slug:'san-pedro', title:'San Pedro La Laguna', summary:'QA only', cover_image:'/images/placeholder.svg', wifi_rating:0, rating:0, vibe:'', highlights:[], full_description:'QA only', weather:{}, activities:[], transport_schedule:[], services:{atms:[],essentials:[]}, guides:[], is_active:true, sort_order:1 };
const variantFixtures = [
  {id:'san-pedro-antigua',origin:'San Pedro La Laguna',destination:'Antigua Guatemala',price:245,schedule:['05:00 → 08:30 [QA]'],duration:'QA',image:'',type:'shared'},
  {id:'catalog-pana-flores-first',description:'Primera clase · Diario. Salida Socialtel; llegada estación FDN; bus alterno 22:00→07:00.',origin:'Panajachel (Atitlán)',destination:'Flores',price:950,schedule:bookingFixture?['16:00 → 06:00 (día siguiente) [QA]']:['06:00 → 19:00 [QA]'],duration:'QA',image:'',type:'shared'},
  {id:'catalog-pana-flores-luxury',description:'Lujo · Diario. Salida Socialtel; llegada estación FDN; bus alterno 22:00→07:00.',origin:'Panajachel (Atitlán)',destination:'Flores',price:1050,schedule:bookingFixture?['16:00 → 06:00 (día siguiente) [QA]']:['07:00 → 20:00 [QA]'],duration:'QA',image:'',type:'shared'}
];
const directionalFixtures = [
  {id:'catalog-antigua-guatemala',origin:'Antigua Guatemala',destination:'Ciudad de Guatemala / Aeropuerto',price:245,schedule:['08:00 → 10:30 [QA]'],duration:'QA',image:'',type:'shared'},
  {id:'catalog-guatemala-sp',origin:'Ciudad de Guatemala / Aeropuerto',destination:'San Pedro La Laguna',price:400,schedule:['13:30 → 19:30 [QA]'],duration:'QA',image:'',type:'shared'},
];
const sparseTown={...town,id:'qa-town-sm',slug:'san-marcos',title:'San Marcos La Laguna',sort_order:2};
const santiagoTown={...town,id:'qa-town-santiago',slug:'santiago',title:'Santiago Atitlán',sort_order:2};
const editorialTowns=[['san-juan','San Juan La Laguna'],['san-marcos','San Marcos La Laguna'],['santa-cruz','Santa Cruz La Laguna'],['panajachel','Panajachel']].map(([slug,title],i)=>({...town,id:'qa-town-'+slug,slug,title,sort_order:i+3}));
// Actual published names/slugs only; isolated synthetic descriptions with no commercial offers.
const experienceFixtures = [
 {id:'qa-horse',slug:'cabalgata-panoramica-san-pedro',pueblo_slug:'san-pedro',title:'Free Riders Horseback Volcano View Trail Adventure',title_en:'Free Riders Horseback Volcano View Trail Adventure',description:'Cabalgata panorámica QA',description_en:'Horseback ride QA',category:'adventure',is_active:true,cover_image:'/images/tours/san-pedro/cabalgata-panoramica-san-pedro.png',images:[]},
 {id:'qa-sunrise',slug:'amanecer-indian-nose-rostro-maya',pueblo_slug:'san-pedro',title:'Amanecer Indian Nose (Rostro Maya)',title_en:'Indian Nose Sunrise (Mayan Face)',description:'Amanecer QA',description_en:'Sunrise QA',category:'adventure',is_active:true,cover_image:'/images/tours/san-pedro/indian-nose-sunrise.png',images:[]},
 {id:'qa-inactive',slug:'inactive-test',pueblo_slug:'san-pedro',title:'Inactive test',category:'wellness',is_active:false}
];
const port = Number(process.env.NF_QA_SUPABASE_PORT || 3101);
const server = createServer((request, response) => {
  const url = new URL(request.url || "/", "http://127.0.0.1");
  const send = (status, data) => {
    response.writeHead(status, { "content-type": "application/json" });
    response.end(JSON.stringify(data));
  };
  if (request.method !== "GET" && request.method !== "HEAD") return send(405, { message: "Read-only QA fixture" });
  if (url.pathname === "/health") return send(200, { ready: true });
  if (url.pathname === "/rest/v1/shuttle_routes") return send(200, [{
    id: "san-pedro-lanquin-night", origin: "San Pedro La Laguna", destination: "Lanquín (Semuc Champey)",
    price: 545, schedule: ["20:00 → 06:30 (día siguiente)"], duration: "10.5 horas", image: "", type: "shared",
    description: "Diario. Salida Talanquera, sin recogida de hotel. Paso por Antigua sin cambio de unidad; llegada al estacionamiento de buses."
  }, ...(guideFixture ? variantFixtures : []), ...(relationFixture?directionalFixtures:[]),...(guidedFixture?[{id:'san-pedro-chichi-market',origin:'San Pedro La Laguna',destination:'Chichicastenango (Market)',price:245,schedule:['Solo jueves y domingos: 07:30 → 09:45 | regreso 14:00 → 16:00'],duration:'Día completo',image:'',type:'shared',description:'4 h en mercado. Solo transporte, no incluye guía. Regreso desde el punto de llegada. Punto de encuentro confirmado con la reserva.'}]:[])]);
  if (url.pathname === '/rest/v1/towns') {
    // The default Home QA follows the native San Pedro and Santiago town links.
    // Preserve the isolated Ghost fixture variants and never query a live DB.
    const towns=guideFixture?(relationFixture?[town,sparseTown]:[town]):[town,santiagoTown,...editorialTowns];
    const slugFilter=url.searchParams.get('slug');
    const rows=towns.filter(row=>slugFilter?.startsWith('eq.')?slugFilter==='eq.'+row.slug:slugFilter?.startsWith('neq.')?slugFilter!=='neq.'+row.slug:true);
    if ((request.headers.accept||'').includes('application/vnd.pgrst.object+json')) return rows.length===1?send(200,rows[0]):send(406,{code:'PGRST116',message:'No matching rows'});
    return send(200,rows);
  }
  if (url.pathname === '/rest/v1/tours') {
    // PostgREST single() returns 406 when no matching DB row exists. This
    // exercises the published local-experience fallback instead of a fake row.
    const fixtures=tourFunnelFixture?experienceFixtures.map(row=>row.id==='qa-horse'?{...row,id:'00000000-0000-4000-8000-000000000001',price_min:350,min_guests:1,max_guests:10,available_days:['Todos los días'],start_times:['10:00'],pickup_time:null}:row.id==='qa-sunrise'?{...row,id:'00000000-0000-4000-8000-000000000002',price_min:150,min_guests:1,max_guests:15,available_days:['Todos los días'],start_times:[],pickup_time:'04:00'}:row):guideFixture?experienceFixtures:[];
    const rows=fixtures.filter(row=>(!url.searchParams.has('id')||url.searchParams.get('id')==='eq.'+row.id)&&(!url.searchParams.has('slug')||url.searchParams.get('slug')==='eq.'+row.slug)&&(!url.searchParams.has('pueblo_slug')||url.searchParams.get('pueblo_slug')==='eq.'+row.pueblo_slug)&&(!url.searchParams.has('is_active')||row.is_active));
    if ((request.headers.accept||'').includes('application/vnd.pgrst.object+json')) return rows.length===1?send(200,rows[0]):send(406,{code:'PGRST116',message:'No matching rows'});
    return send(200,rows);
  }
  if (url.pathname === '/rest/v1/guides') return send(200,[]);
  if (url.pathname !== "/rest/v1/places") return send(404, { code: "PGRST205", message: "This table is not part of the read-only QA fixture" });
  const rows = [...mapPlaces, inactiveMapPlace];
  const active = url.searchParams.get("is_active");
  const result = active === "eq.true" ? rows.filter(row => row.is_active) : rows;
  return send(200, result.sort((a, b) => a.name.localeCompare(b.name)));
});
server.listen(port, "127.0.0.1", () => console.log("Local map fixture ready"));
