// LuQI / CMCC Loon check-in v0.3.0
// Explicitly configured SSO authorization, startup/cron/manual runs, or authenticated activity status.
// Never collect native app credentials, forge signatures, or export authorization data.
// Optional server-issued renewal credential is stored locally only with explicit opt-in.
(async function () {
  const BASE = 'https://wx.10086.cn/qwhdhub/api/mark/mark31/';
  const key = 'luqi.cmcc.v030.';
  let arg = {};
  try { const a=typeof $argument==='undefined'?{}:$argument; arg=typeof a==='string'?JSON.parse(a):a||{}; } catch(_) { arg={}; }
  const on = (name, def) => arg[name] == null ? def : arg[name] === true || arg[name] === 'true' || arg[name] === '1';
  const day = new Date(Date.now() + 8 * 3600000).toISOString().slice(0,10).replace(/-/g,'');
  const log = s => console.log('[CMCC v0.3.0] ' + s);
  const debug = on('debug',false);
  const read = k => { try { return $persistentStore.read(key+k); } catch (_) { return null; } };
  const write = (k,v) => { try { return $persistentStore.write(String(v),key+k); } catch (_) { return false; } };
  const post = (url,headers,body) => new Promise((resolve,reject) => {
    $httpClient.post({url,headers,body,timeout:6000,'auto-redirect':false,'auto-cookie':false},(err,res,data)=>{
      if(err) return reject(new Error('网络请求失败'));
      if(!res || Number(res.status)!==200) return reject(new Error('HTTP '+(res ? res.status : '未知')));
      try { resolve({json:JSON.parse(data),headers:res.headers||{}}); } catch (_) { reject(new Error('非 JSON 响应')); }
    });
  });
  const get = (h,n) => { const k=Object.keys(h||{}).find(x=>x.toLowerCase()===n); return k ? h[k] : undefined; };
  const ok = j => j && j.code==='SUCCESS' && j.success===true;
  const inspect = j => {
    if(!ok(j) || !j.data || !Array.isArray(j.data.markstatus)) throw new Error('签到状态未通过校验，请在官方 APP 重新登录');
    const d=j.data, t=d.markstatus.find(x=>String(x.date)===day);
    if(!t || !['0','1'].includes(String(t.status))) throw new Error('今日状态未知，已停止操作');
    return {done:String(t.status)==='1', count:d.markstatus.filter(x=>String(x.status)==='1').length,
      awards:Array.isArray(d.taskAwardChance)?d.taskAwardChance:[]};
  };
  const send = async (title,msg,forceLocal=false) => {
    log(title+'：'+msg);
    if(forceLocal||on('local_notice',true)) { try{$notification.post('中国移动自动签到',title,msg);log('已调用系统通知 API');}catch(_){log('本地通知调用失败');} } else log('系统通知已关闭');
    const url=String(arg.feishu||'').trim();
    if(!url) {log('未配置飞书 Webhook，跳过');return;}
    if(!/^https:\/\/open\.feishu\.cn\/open-apis\/bot\/v2\/hook\/[A-Za-z0-9_-]+$/.test(url)) {log('飞书地址格式不正确');return;}
    try {
      const payload={msg_type:'text',content:{text:'中国移动签到\n'+title+'\n'+msg}};
      const secret=String(arg.feishu_secret||'').trim();
      if(secret) {
        const ts=String(Math.floor(Date.now()/1000));
        payload.timestamp=ts;payload.sign=b64(hmacEmpty(utf8(ts+'\n'+secret)));
        log('已生成飞书签名');
      }
      const r=await post(url,{'Content-Type':'application/json'},JSON.stringify(payload));
      if(r.json.code===0||r.json.StatusCode===0) log('飞书推送成功'); else {const code=r.json.code??r.json.StatusCode??r.json.status_code; log('飞书推送失败，错误码 '+( /^-?\d+$/.test(String(code)) ? code : '未知'));}
    } catch(e) {log('飞书推送失败：'+e.message);}
  };
  function b64(bytes){ const a='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'; let out=''; for(let i=0;i<bytes.length;i+=3){const x=bytes[i],y=bytes[i+1]||0,z=bytes[i+2]||0;out+=a[x>>2]+a[((x&3)<<4)|(y>>4)]+(i+1<bytes.length?a[((y&15)<<2)|(z>>6)]:'=')+(i+2<bytes.length?a[z&63]:'=');}return out; }
  function utf8(str) {
    const a=[];for(const ch of str){const c=ch.codePointAt(0);if(c<128)a.push(c);else if(c<2048)a.push(192|(c>>6),128|(c&63));else if(c<65536)a.push(224|(c>>12),128|((c>>6)&63),128|(c&63));else a.push(240|(c>>18),128|((c>>12)&63),128|((c>>6)&63),128|(c&63));}return a;
  }
  function sha256(bytes){
    const K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
    const H=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    const m=Array.from(bytes),bits=m.length*8; m.push(128);while(m.length%64!==56)m.push(0);const hi=Math.floor(bits/4294967296),lo=bits>>>0;for(const n of [hi,lo])for(let j=24;j>=0;j-=8)m.push((n>>>j)&255);
    const rr=(n,b)=>(n>>>b)|(n<<(32-b));const w=new Int32Array(64);
    for(let off=0;off<m.length;off+=64){for(let i=0;i<16;i++){const p=off+i*4;w[i]=(m[p]<<24)|(m[p+1]<<16)|(m[p+2]<<8)|m[p+3];}for(let i=16;i<64;i++){const x=w[i-15],y=w[i-2];w[i]=(w[i-16]+(rr(x,7)^rr(x,18)^(x>>>3))+w[i-7]+(rr(y,17)^rr(y,19)^(y>>>10)))|0;}let [a,b,c,d,e,f,g,h]=H;for(let i=0;i<64;i++){const t1=(h+(rr(e,6)^rr(e,11)^rr(e,25))+((e&f)^(~e&g))+K[i]+w[i])|0;const t2=((rr(a,2)^rr(a,13)^rr(a,22))+((a&b)^(a&c)^(b&c)))|0;h=g;g=f;f=e;e=(d+t1)|0;d=c;c=b;b=a;a=(t1+t2)|0;}[a,b,c,d,e,f,g,h].forEach((v,i)=>{H[i]=(H[i]+v)|0;});}
    return H.flatMap(n=>[n>>>24,(n>>>16)&255,(n>>>8)&255,n&255]);
  }
  function hmacEmpty(keyBytes){let k=keyBytes.length>64?sha256(keyBytes):keyBytes.slice();while(k.length<64)k.push(0);return sha256(k.map(x=>x^0x5c).concat(sha256(k.map(x=>x^0x36))));}
  const HOST = 'https://wx.10086.cn';
  const ACT = HOST+'/qwhdhub/qwhdmark/1021122301?channelId=P00000057578';
  const LAUNCH = 'https://client.app.coc.10086.cn/biz-orange/DN/refreshSession';
  const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148/wkwebview leadeon/12.5.9/CMCCIT';
  // The SSO protocol below is an experimental adaptation of the public description
  // at github.com/mli84/cmcc-auto-checkin. Request encoding verified against the user-provided HAR.
  // No credentials from the HAR are embedded or captured by this script.
  // All credentials must be provided explicitly for the user's own authorized account.
  // No native traffic credentials are read by this branch. No redirects are followed.
  const cfg = n=>String(arg[n]??'').trim();
  const accountKey=()=>b64(sha256(utf8([cfg('sso_phone'),cfg('province'),cfg('city'),cfg('carrier'),cfg('sso_token')].join('\n')))).slice(0,24);
  const sessionKey=()=> 'sso.jwt.'+accountKey();
  const official = (url, path) => {
    if(typeof url!=='string'||/[\x00-\x20\\]/.test(url)||url.length>16000)throw new Error('活动地址无效');
    const re=path==='login'?/^https:\/\/wx\.10086\.cn\/qwhdsso\/(?:login|appTokenLogin)(?:\?[^#]*)?$/:path==='activity'?/^https:\/\/wx\.10086\.cn\/qwhdhub\/qwhdmark\/1021122301(?:\?[^#]*)?$/:/^https:\/\/wx\.10086\.cn\/qwhdhub\/api\/mark\/mark31\/(?:markstatus|domark|taskAward\/\d{1,12})$/;
    if(!re.test(url))throw new Error('SSO 返回未确认的官方路径，已停止');
    return url;
  };
  function makeJar(){
    const jar=new Map();
    return {
      update(h,url){
        const raw=get(h,'set-cookie');if(!raw)return;
        const path=url.slice(HOST.length).split('?')[0];
        const fallback=path.substring(0,path.lastIndexOf('/'))||'/';
        for(const row of (Array.isArray(raw)?raw:[raw]).flatMap(x=>String(x).split(/,(?=\s*[A-Za-z0-9_.-]+=)/))){
          const parts=row.trim().split(';'), m=parts.shift().match(/^([A-Za-z0-9_.-]+)=([^\r\n;]*)$/);if(!m)continue;
          const attrs={};for(const p of parts){const [n,...v]=p.trim().split('=');attrs[n.toLowerCase()]=v.join('=');}
          const domain=String(attrs.domain||'wx.10086.cn').replace(/^\./,'').toLowerCase();
          if(!['wx.10086.cn','10086.cn'].includes(domain))continue;
          const cp=attrs.path&&attrs.path.startsWith('/')?attrs.path:fallback;
          const k=m[1]+'|'+cp+'|'+domain;
          const max=attrs['max-age']!==undefined?Number(attrs['max-age']):null;
          const expires=max!==null&&Number.isFinite(max)?Date.now()+max*1000:attrs.expires?Date.parse(attrs.expires):Infinity;
          if(!m[2]||expires<=Date.now())jar.delete(k);else jar.set(k,{name:m[1],value:m[2],path:cp,expires});
        }
      },
      header(url){const p=url.slice(HOST.length).split('?')[0];return [...jar.values()].filter(c=>c.expires>Date.now()&&(p===c.path||p.startsWith(c.path.endsWith('/')?c.path:c.path+'/'))).sort((a,b)=>b.path.length-a.path.length).map(c=>c.name+'='+c.value).join('; ');}
    };
  }
  function sessionRequest(jar,url,kind,method='GET',headers={},body){
    official(url,kind);
    return new Promise((resolve,reject)=>{
      const cookie=jar.header(url), h={...headers};if(cookie)h.cookie=cookie;
      const opt={url,headers:h,timeout:8000,'auto-redirect':false,'auto-cookie':false};if(body!==undefined)opt.body=body;
      $httpClient[method.toLowerCase()](opt,(err,res,data)=>{
        if(err||!res)return reject(new Error('官方接口网络请求失败'));
        const status=Number(res.status);if(status!==200)return reject(new Error('官方接口 HTTP '+status));
        jar.update(res.headers||{},url);resolve(typeof data==='string'?data:'');
      });
    });
  }
  function parse(body){try{return JSON.parse(body);}catch(_){throw new Error('官方接口未返回有效 JSON');}}
  async function establishSSO(){
    if(!on('sso_enabled',true))throw new Error('SSO 后台授权已关闭');
    const phone=cfg('sso_phone'),province=cfg('province'),city=cfg('city'),carrier=cfg('carrier'),token=cfg('sso_token');
    if(!/^1\d{10}$/.test(phone)||!/^\d{2,6}$/.test(province)||!/^\d{2,6}$/.test(city)||!/^\d{1,4}$/.test(carrier)||!token||token.length>16000)throw new Error('SSO 未配置：需要本人有效授权凭证及手机号、省市编码');
    const cache=on('sso_cache',false), cacheKey=sessionKey();
    if(!cache)write(cacheKey,'');
    const jwt=cache?read(cacheKey):null;
    const jar=makeJar();
    const webHeaders={'user-agent':UA,'accept-language':'zh-CN,zh-Hans;q=0.9'};
    const started=Date.now();
    log('SSO 1/3：访问官方登录入口');
    const entry=HOST+'/qwhdsso/login?dlwmh=true&actUrl='+encodeURIComponent(ACT);
    const html=await sessionRequest(jar,entry,'login','GET',{...webHeaders,accept:'text/html'});
    const m=html.match(/\bloginPath\s*=\s*(['"])([^'"\r\n]+)\1/);
    if(!m||!/^\/appTokenLogin(?:\?[^#]*)?$/.test(m[2]))throw new Error('SSO 登录入口未提供可识别的授权路径');
    const login=HOST+'/qwhdsso'+m[2];
    log('SSO 2/3：申请正常活动会话（Base64 JSON）');
    const input={provinceCode:province,cityCode:city,userCheckId:Number(phone).toString(16),carrierOperator:carrier,appVersionCode:'12.5.9',took:Math.max(0,Date.now()-started),jwtToken:jwt||null,token:jwt?'':token};
    const j=parse(await sessionRequest(jar,login,'login','POST',{...webHeaders,accept:'application/json','content-type':'application/json;charset=UTF-8',origin:HOST,referer:entry},b64(utf8(JSON.stringify(input)))));
    if(!ok(j)||!j.data||typeof j.data.url!=='string'){
      if(jwt)write(cacheKey,'');
      throw new Error(jwt?'续期凭证未获授权，已清除本地续期记录；请确认授权后再手动运行':'SSO 未获服务端授权，请检查凭证或重新正常授权');
    }
    const referer=official(j.data.url,'activity');
    log('SSO 3/3：建立并核验活动会话');
    await sessionRequest(jar,referer,'activity','GET',{...webHeaders,accept:'text/html'});
    if(!/(?:^|;\s*)QWHD_SESSION_TOKEN=/.test(jar.header(BASE+'markstatus')))throw new Error('未获得有效活动会话 Cookie');
    const headers={...webHeaders,accept:'application/json','content-type':'application/json;charset=UTF-8',origin:HOST,referer,'login-check':'1','x-requested-with':'XMLHttpRequest'};
    const call=async(p,body='e30=')=>parse(await sessionRequest(jar,BASE+p,'api','POST',headers,body));
    const state=inspect(await call('markstatus'));
    log('SSO 会话核验通过');
    if(cache&&typeof j.data.jwt==='string'&&j.data.jwt.length>0&&j.data.jwt.length<16000){if(!write(cacheKey,j.data.jwt))log('续期凭证本地保存失败');}
    return {call,state};
  }
  const eligible = s => on('auto_award',true) ? s.awards.filter(x=>x && x.taskType==='accumulate' && x.lottery===false && String(x.prizeType)==='1' && x.status==null && /^\d{1,12}$/.test(String(x.id))) : [];
  let locked=false,lockId='';
  function lock(){const old=Number(read('lock')||0);if(old && Date.now()-old<110000)return false;lockId=String(Date.now());locked=write('lock',lockId);return locked;}
  async function business(call,state,forceResult=false){
    if(!state)state=inspect(await call('markstatus'));
    let claimed=false;
    if(!state.done){
      const payload=b64(utf8(JSON.stringify({date:day})));
      try{await call('domark',payload);}catch(_){log('签到请求结果未确认，查询实际状态');}
      state=inspect(await call('markstatus'));
      if(!state.done)throw new Error('服务端未确认今日签到成功');
      claimed=true;
    }
    const awards=[],failed=[];
    for(const t of eligible(state).slice(0,2)){
      try{const r=await call('taskAward/'+String(t.id));if(ok(r)&&r.data&&typeof r.data.prizeName==='string')awards.push(r.data.prizeName.slice(0,80));else failed.push(String(t.id));}catch(_){failed.push(String(t.id));}
    }
    if(claimed||awards.length||failed.length){write('already',day);await send(claimed?'签到成功':failed.length?'领奖部分未确认':'奖励领取成功','本月累计 '+state.count+' 天'+(awards.length?'\n领取：'+awards.join('、'):'')+(failed.length?'\n部分奖励未确认，请在 APP 查看。':''));}
    else if(forceResult||(on('repeat_notice',false)&&(debug||read('already')!==day))){write('already',day);await send('今日已签到','本月累计 '+state.count+' 天');}
    else log('服务端确认已签到');
    return {done:state.done,awardsPending:failed.length>0||eligible(state).length>2};
  }
  async function background(mode){
    const id=accountKey(), success='bg.ok.'+id, attempt='bg.last.'+id;
    if(mode!=='manual'&&mode!=='diagnostic'&&read(success)===day){log('今日后台签到已核验，跳过');return;}
    if(mode!=='manual'&&mode!=='diagnostic'&&!debug&&Date.now()-Number(read(attempt)||0)<600000){log('后台尝试冷却中');return;}
    if(!lock()){log('已有任务执行或无法加锁');return;}
    write(attempt,Date.now());
    try{const {call,state}=await establishSSO();if(mode==='diagnostic'){await send('SSO 授权诊断通过','服务端已确认活动会话有效；今日'+(state.done?'已签到':'尚未签到')+'，本月累计 '+state.count+' 天。本次仅查询，未签到或领奖。',true);return;}const result=await business(call,state,mode==='manual');if(result.done&&!result.awardsPending)write(success,day);}
    catch(e){log('后台签到未完成：'+String(e.message||'未知错误'));if(mode==='manual'||mode==='diagnostic'||on('launch_notice',true))await send('后台签到未完成',String(e.message||'未知错误'));}
  }
  try{
    const hasRequest=typeof $request!=='undefined' && $request;
    const tag=typeof $script!=='undefined'&&$script?String($script.name||''):'';
    log('脚本启动：'+(hasRequest?'HTTP 触发':tag||'手动通知测试'));
    if(!on('enabled',true))return;
    if(!hasRequest){
      if(tag==='移动每日定时签到'){if(on('cron_enabled',false))await background('cron');return;}
      if(tag==='移动后台签到'){await background('manual');return;}
      if(tag==='移动SSO授权诊断'){await background('diagnostic');return;}
      if(tag==='移动清除续期记录'){write(sessionKey(),'');await send('续期记录已清除','已清除当前配置对应的本地续期凭证。',true);return;}
      await send('通知测试','v0.3.0 通知测试，未执行签到。',true);return;
    }
    if(typeof $response==='undefined'||!$response)return;
    const path=String($request.url||'').split(/[?#]/)[0];
    if(path===LAUNCH){
      if(String($request.method).toUpperCase()!=='POST'||Number($response.status)!==200){log('原生会话刷新未成功');return;}
      if(!on('launch_probe',true)){log('首页后台签到已关闭');return;}
      await background('launch');return;
    }
    if(path!==BASE+'markstatus'||!on('activity_fallback',true)||String($request.method).toUpperCase()!=='POST')return;
    if(Number($response.status)!==200)throw new Error('官方签到状态 HTTP '+Number($response.status));
    let state=inspect(JSON.parse($response.body));
    if(!lock()){log('已有任务执行或无法加锁');return;}
    if(state.done&&!eligible(state).length){await business(()=>{throw new Error('无需调用');},state);return;}
    // Preserve the already-authorized H5 activity mode from v0.1.2; no native-cookie reuse.
    const original=$request.headers||{},headers={};
    for(const n of ['accept','content-type','origin','referer','user-agent','x-requested-with','login-check','cookie']){const v=get(original,n);if(v!=null)headers[n]=Array.isArray(v)?v.join(n==='cookie'?'; ':', '):String(v);}
    if(!headers.cookie||!headers['login-check'])throw new Error('活动请求缺少正常授权会话');
    const updateCookies=h=>{const raw=get(h,'set-cookie');if(!raw)return;const jar={};for(const item of headers.cookie.split(/;\s*/)){const p=item.indexOf('=');if(p>0)jar[item.slice(0,p).trim()]=item.slice(p+1);}for(const line of (Array.isArray(raw)?raw:[raw]).flatMap(x=>String(x).split(/,(?=\s*[A-Za-z0-9_.-]+=)/))){const m=line.trim().match(/^(QWHD_SESSION_TOKEN|qwhd_center_router)=([^;]*)/i);if(m&&m[2])jar[m[1]]=m[2];}headers.cookie=Object.keys(jar).map(n=>n+'='+jar[n]).join('; ');};
    updateCookies($response.headers||{});
    const call=async(p,body='e30=')=>{const r=await post(BASE+p,headers,body);updateCookies(r.headers);return r.json;};
    await business(call,inspect(await call('markstatus')));
  }catch(e){const now=Date.now();if(debug||now-Number(read('last_error')||0)>600000){write('last_error',now);await send('执行未完成',e instanceof SyntaxError?'官方响应解析失败':String(e.message||'未知错误').slice(0,120));}else log('重复错误，已抑制通知');}
  finally{if(locked&&read('lock')===lockId)write('lock','0');log('脚本结束');$done({});}
})();
