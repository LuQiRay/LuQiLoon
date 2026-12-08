// LuQI / CMCC Loon check-in v0.1.3
// Manual notification test, startup activity-access experiment, or authenticated activity status.
// No login secrets are embedded, logged, persisted or sent to notification services.
(async function () {
  const BASE = 'https://wx.10086.cn/qwhdhub/api/mark/mark31/';
  const key = 'luqi.cmcc.v013.';
  const arg = typeof $argument === 'object' && $argument ? $argument : {};
  const on = (name, def) => arg[name] == null ? def : arg[name] === true || arg[name] === 'true' || arg[name] === '1';
  const day = new Date(Date.now() + 8 * 3600000).toISOString().slice(0,10).replace(/-/g,'');
  const log = s => console.log('[CMCC v0.1.3] ' + s);
  const debug = on('debug',true);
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
  const ACT = HOST+'/qwhdhub/qwhdmark/1021122301';
  const LAUNCH = 'https://client.app.coc.10086.cn/biz-orange/DN/refreshSession';
  const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148/wkwebview leadeon/12.5.9/CMCCIT';
  // Read-only probe: use Loon's own cookie store; never copy native authentication material.
  // Only a server-confirmed, already-authorized activity session can run business calls.
  const probe = (url,method='GET',headers={},body) => new Promise((resolve,reject)=>{
    if(!url.startsWith(HOST+'/'))return reject(new Error('活动地址不受信任'));
    const opt={url,headers,timeout:6000,'auto-redirect':false,'auto-cookie':true};
    if(body!==undefined)opt.body=body;
    $httpClient[method.toLowerCase()](opt,(err,res,data)=>{
      if(err||!res)return reject(new Error('活动网络请求失败'));
      resolve({status:Number(res.status),headers:res.headers||{},body:typeof data==='string'?data:''});
    });
  });
  const eligible = s => on('auto_award',true) ? s.awards.filter(x=>x && x.taskType==='accumulate' && x.lottery===false && String(x.prizeType)==='1' && x.status==null && /^\d{1,12}$/.test(String(x.id))) : [];
  let locked=false,lockId='';
  function lock(){const old=Number(read('lock')||0);if(old && Date.now()-old<90000)return false;lockId=String(Date.now());locked=write('lock',lockId);return locked;}
  async function business(call,state){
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
    else if(on('repeat_notice',true)&&(debug||read('already')!==day)){write('already',day);await send('今日已签到','本月累计 '+state.count+' 天');}
    else log('服务端确认已签到');
  }
  try{
    const hasRequest=typeof $request!=='undefined' && $request;
    log('脚本启动：'+(hasRequest?'HTTP 触发':'通知测试'));
    if(!on('enabled',true))return;
    if(!hasRequest){await send('通知测试','v0.1.3 通知测试，未执行签到。',true);return;}
    if(typeof $response==='undefined'||!$response)return;
    const path=String($request.url||'').split(/[?#]/)[0];
    if(path===LAUNCH){
      if(Number($response.status)!==200){log('原生会话刷新未成功');return;}
      if(!on('launch_probe',true)){log('首页后台尝试已关闭');return;}
      if(!debug&&Date.now()-Number(read('last_probe')||0)<600000){log('首页尝试冷却中');return;}
      if(!lock()){log('已有任务执行或无法加锁');return;}
      write('last_probe',Date.now());
      log('首页触发：尝试后台打开官方活动地址');
      const page=await probe(ACT,'GET',{'user-agent':UA,'accept':'text/html'});
      log('活动页面 HTTP '+page.status);
      if(page.status!==200){if(on('launch_notice',true))await send('后台活动访问未完成','活动入口 HTTP '+page.status+'；未执行签到。');return;}
      const headers={'user-agent':UA,'accept':'application/json','content-type':'application/json;charset=UTF-8','origin':HOST,'referer':ACT,'login-check':'1','x-requested-with':'XMLHttpRequest'};
      const call=async(p,body='e30=')=>{
        if(!/^(markstatus|domark|taskAward\/\d{1,12})$/.test(p))throw new Error('不允许的活动操作');
        const r=await probe(BASE+p,'POST',headers,body);
        if(r.status!==200)throw new Error('活动接口 HTTP '+r.status);
        try{return JSON.parse(r.body);}catch(_){throw new Error('活动接口未返回 JSON');}
      };
      let state;
      try{state=inspect(await call('markstatus'));}catch(_){log('首页后台访问未取得有效活动会话；不执行签到');if(on('launch_notice',true))await send('后台签到未完成','已尝试后台访问活动，但服务端未确认登录会话。请使用官方 APP 活动页登录。');return;}
      await business(call,state);return;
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
