// Supabase Edge Function: fitmate-coach. Deploy with platform JWT verification OFF;
// the function verifies each user's JWT against Supabase Auth itself before any privileged action.
import { createClient } from 'npm:@supabase/supabase-js@2';
const ORIGIN='https://fitmate-workout.pages.dev';
const URL=Deno.env.get('SUPABASE_URL')||'';
const getKey=(plural:string,legacy:string)=>{try{const keys=JSON.parse(Deno.env.get(plural)||'{}');return keys.default||Object.values(keys)[0]||Deno.env.get(legacy)||'';}catch{return Deno.env.get(legacy)||'';}};
const PUBLIC=getKey('SUPABASE_PUBLISHABLE_KEYS','SUPABASE_ANON_KEY') as string;
const SERVICE=getKey('SUPABASE_SECRET_KEYS','SUPABASE_SERVICE_ROLE_KEY') as string;
const CORS={'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin','Cache-Control':'no-store'};
const reply=(value:unknown,status=200)=>new Response(JSON.stringify(value),{status,headers:{...CORS,'Content-Type':'application/json; charset=utf-8'}});
const fail=(message:string,status:number)=>reply({error:message},status);
const str={type:'string'};
const schema={type:'object',additionalProperties:false,required:['summary','findings','strengths','next_session'],properties:{summary:str,findings:{type:'array',maxItems:2,items:{type:'object',additionalProperties:false,required:['priority','title','evidence','interpretation','correction'],properties:{priority:{type:'string',enum:['높음','보통']},title:str,evidence:str,interpretation:str,correction:str}}},strengths:{type:'array',maxItems:1,items:str},next_session:{type:'object',additionalProperties:false,required:['reason','focus'],properties:{reason:str,focus:str}}}};
const instructions=`당신은 FitMate 운동 기록 분석 코치다. 쉬운 한국어만 사용한다. 숫자에 근거한 핵심 개선점 최대 2개, 장점 최대 1개, 다음 운동 행동 한 가지를 제시한다. 각 문장은 40~60자 이내. 입력의 숫자만 근거로 삼고 없는 사실이나 원인을 만들지 않는다. 영어 변수명, 자료 개수, 분석 과정 설명을 출력하지 않는다. 절대 각도나 시간만으로 잘못된 자세라고 단정하지 않는다. 스쿼트는 최저 무릎 각도, 팔굽혀펴기와 턱걸이는 최저 팔꿈치 각도, 윗몸일으키기는 최대 상체 기울기다. 몸통 지표는 팔굽혀펴기에서 정렬 편차, 그 외에는 기울기이며 윗몸일으키기에서는 없다. 세트 내 휴식과 동작 시간은 별개다. 통증, 부상 위험, 좌우 비대칭, 실제 피로는 판정하지 않는다. 필요하면 편안한 움직임과 일정한 속도를 제안한다. 목표 횟수나 점수를 새로 정하지 않는다. 데이터 부족 시 개선점을 억지로 만들지 않는다.`;
const num=(v:unknown,max:number)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=max?Math.round(v*100)/100:null;
const short=(v:unknown,n:number)=>typeof v==='string'?v.trim().slice(0,n):'';
function prepare(s:any,exercise:string){
  if(!s||!Array.isArray(s.records)||s.records.length>2000)throw Error('bad record');
  const records=s.records.filter((r:any)=>r&&typeof r==='object'&&r.mode!=='demo');
  if(records.length<3)return null;
  const selected=records.length<=100?records:records.filter((_:any,i:number)=>Math.floor(i*100/records.length)!==Math.floor((i-1)*100/records.length)).slice(0,100);
  return {exercise,total:records.length,target:num(s.target,100),sets:num(s.sets,20),records:selected.map((r:any)=>({set:num(r.set,20),rep:num(r.rep,100),angle:num(r.low,180),body:exercise==='situp'?null:num(r.torsoTiltMax,180),up:num(r.upSec,600),down:num(r.downSec,600),gap:r.rep===1?null:num(r.gapSec,600)}))};
}
Deno.serve(async(req:Request)=>{
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:CORS});
  if(req.method!=='POST')return fail('지원하지 않는 요청입니다.',405);
  if(req.headers.get('origin')!==ORIGIN)return fail('FitMate 앱에서 요청해 주세요.',403);
  if(!URL||!PUBLIC||!SERVICE)return fail('서버 연결 설정을 확인해 주세요.',503);
  const token=req.headers.get('Authorization')?.match(/^Bearer (.+)$/i)?.[1];if(!token)return fail('로그인이 필요합니다.',401);
  const auth=createClient(URL,PUBLIC,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:{user},error:authError}=await auth.auth.getUser(token);
  if(authError||!user)return fail('로그인 상태를 확인해 주세요.',401);
  const emails=(Deno.env.get('FITMATE_AI_EMAILS')||'').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean);
  if(!user.email_confirmed_at||!emails.includes((user.email||'').toLowerCase()))return fail('GPT 분석이 허용된 계정이 아닙니다.',403);
  const admin=createClient(URL,SERVICE,{auth:{persistSession:false,autoRefreshToken:false}});
  let sid='';let reserved=false;
  try{
    if(Number(req.headers.get('content-length')||0)>2048)return fail('잘못된 요청입니다.',400);
    const body=await req.text();if(body.length>2048)return fail('잘못된 요청입니다.',400);
    const input=JSON.parse(body);sid=input.session_id;
    if(typeof sid!=='string'||!/^[-a-zA-Z0-9_]{1,150}$/.test(sid))return fail('운동 기록 번호가 올바르지 않습니다.',400);
    const {data:old,error:oldError}=await admin.from('fitmate_gpt').select('status,result,model').eq('user_id',user.id).eq('session_id',sid).maybeSingle();if(oldError)throw oldError;
    if(old?.status==='complete')return reply({analysis:old.result,model:old.model,cached:true});
    if(old?.status==='processing')return fail('이미 분석 요청이 처리 중입니다. 기록을 다시 동기화해 주세요.',409);
    if(old?.status==='failed')return fail('이 기록의 이전 분석 요청이 실패했습니다. 중복 과금 방지를 위해 관리자 확인이 필요합니다.',409);
    const key=Deno.env.get('OPENAI_API_KEY');if(!key)return fail('관리자가 분석용 API 키를 등록해야 합니다.',503);
    const model='gpt-5.4-mini';
    const {data:row,error:rowError}=await admin.from('workout_records').select('exercise,session_data').eq('user_id',user.id).eq('session_id',sid).maybeSingle();if(rowError)throw rowError;if(!row)return fail('동기화된 운동 기록을 찾지 못했습니다.',404);
    const measurements=prepare(row.session_data,row.exercise);if(!measurements)return fail('최소 3회 운동 기록이 필요합니다.',400);
    const {data:state,error:reserveError}=await admin.rpc('fitmate_reserve',{p_user_id:user.id,p_session_id:sid});if(reserveError)throw reserveError;
    if(state==='limit')return fail('오늘의 GPT 분석 한도에 도달했습니다. 기본 무료 분석은 계속 사용할 수 있어요.',429);
    if(state!=='reserved'){if(state==='complete'){const {data}=await admin.from('fitmate_gpt').select('result,model').eq('user_id',user.id).eq('session_id',sid).single();if(data?.result)return reply({analysis:data.result,model:data.model,cached:true});}return fail('이미 요청된 기록이거나 삭제된 기록입니다. 동기화해 주세요.',409);}
    reserved=true;
    const res=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify({model,instructions,input:JSON.stringify(measurements),store:false,max_output_tokens:1000,reasoning:{effort:'none'},text:{format:{type:'json_schema',name:'fitmate_report',strict:true,schema}}}),signal:AbortSignal.timeout(45_000)});
    if(!res.ok)throw Error('OpenAI HTTP '+res.status);
    const result=await res.json();const text=(result.output||[]).flatMap((o:any)=>o.content||[]).filter((c:any)=>c.type==='output_text').map((c:any)=>c.text).join('');const raw=JSON.parse(text);
    if(!raw.summary||!Array.isArray(raw.findings)||!Array.isArray(raw.strengths)||!raw.next_session)throw Error('invalid report');
    const analysis={summary:short(raw.summary,70),findings:raw.findings.slice(0,2).map((r:any)=>({priority:r.priority==='높음'?'높음':'보통',title:short(r.title,24),evidence:short(r.evidence,45),interpretation:short(r.interpretation,60),correction:short(r.correction,60)})),strengths:raw.strengths.slice(0,1).map((v:unknown)=>short(v,50)),next_session:{decision:'유지',reps_per_set:measurements.target,sets:measurements.sets,reason:short(raw.next_session.reason,60),focus:short(raw.next_session.focus,40)}};
    const {data:saved,error:saveError}=await admin.from('fitmate_gpt').update({status:'complete',result:analysis,model}).eq('user_id',user.id).eq('session_id',sid).eq('status','processing').select('session_id').maybeSingle();if(saveError||!saved)throw Error('save failed');
    return reply({analysis,model,cached:false});
  }catch(e){console.error('fitmate coach failure',e instanceof Error?e.message:'database error');if(reserved)await admin.from('fitmate_gpt').update({status:'failed'}).eq('user_id',user.id).eq('session_id',sid).eq('status','processing');return fail('분석을 완료하지 못했습니다. 서버 설정과 API 사용 가능 금액을 확인해 주세요.',502);}
});
