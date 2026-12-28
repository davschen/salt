import http from 'node:http'; import fs from 'node:fs';
const S=process.cwd()+'/supabase/functions/_shared/';
const P=await import(S+'page.ts'); const {FONTS}=await import(S+'fonts.ts');
const T=['Chicken cutlet with lemon and capers','Tomato soup','Weeknight dan dan noodles','Peking duck, the long way round','Focaccia','Beans on toast'];
const rec=(n:number,paid=(i:number)=>i>1)=>T.slice(0,n).map((title,i)=>({id:'r'+i,title,paid:paid(i),credit:i===1?'Video by Ana, CC BY 4.0':null,stream:'/v.m3u8',poster:`/img/${i%4+1}.jpg`}));
const maria=(o={})=>({link:'maria',name:'Maria Costa',bio:'Portuguese home cooking for weeknights. New recipe every Sunday, all the slow ones too.',photo:'/img/1.jpg',recipes:rec(6),offer:{cents:700,trial:0,who:{link:'maria'}},...o});
const j=(v:string,o={})=>({verdict:v,email:'david.chen96@gmail.com',creator:'Maria Costa',link:'maria',cents:700,free:false,...o});
const four='Portuguese home cooking for weeknights, and the slow ones on Sundays. I grew up over a bakery in Porto and still get up too early. Everything here is tested twice, in a kitchen as small as yours, with a pan that has seen better days.';
const R:Record<string,()=>any>={
 '/one':()=>P.creatorPage(maria({recipes:rec(1)})),'/two':()=>P.creatorPage(maria({recipes:rec(2,(i:number)=>i>0)}),true,'/join'),'/twenty':()=>P.creatorPage(maria({recipes:Array.from({length:20},(_,i)=>({...rec(6)[i%6],id:'q'+i}))}),true,'/join'),'/worst':()=>P.creatorPage(maria({name:'Bartholomew Featherstonehaugh',bio:four}),true,'/join'),'/worst-none':()=>P.creatorPage(maria({name:'Bartholomew Featherstonehaugh',bio:four,recipes:[],offer:undefined})),'/sub':()=>P.creatorPage(maria(),true,'/join'),'/trial':()=>P.creatorPage(maria({offer:{cents:700,trial:7,who:{link:'maria'}}}),true,'/join'),
 '/soon':()=>P.creatorPage(maria({offer:undefined})),'/none':()=>P.creatorPage(maria({recipes:[],bio:'',offer:undefined})),
 '/none-bio':()=>P.creatorPage(maria({recipes:[],offer:undefined})),'/free':()=>P.creatorPage(maria({recipes:rec(2,()=>false)}),true,'/join'),
 '/long':()=>P.creatorPage(maria({name:'Bartholomew Featherstonehaugh',bio:'Bread.'}),true,'/join'),'/allpaid':()=>P.creatorPage(maria({recipes:rec(4,()=>true)}),true,'/join'),
 '/in':()=>P.joinedPage(j('in')),'/already':()=>P.joinedPage(j('already')),'/had':()=>P.joinedPage(j('trial',{free:true})),'/self':()=>P.joinedPage(j('self')),'/gone':()=>P.joinedPage(j('gone')),
 '/nothere':()=>P.notHere(),'/subscriptions':()=>P.subscriptionsPage('/ask'),'/manage':()=>P.managePage('/ask2')};
http.createServer(async(q,s)=>{const u=q.url!.split('?')[0];
 if(u.startsWith('/img/')){s.setHeader('content-type','image/jpeg');return s.end(fs.readFileSync(process.cwd()+'/web/steps/'+u.slice(5)))}
 const f=/^\/_\/(.+)\.woff2$/.exec(u);if(f){return s.end(Buffer.from(FONTS[f[1]],'base64'))}
 if(u==='/join'){s.statusCode=400;return s.end(JSON.stringify({error:'That didn’t go through. Try again.'}))}
 if(u==='/ask')return s.end('{"ok":true}'); if(u==='/ask2')return s.end(JSON.stringify({pages:[{url:'#',creators:['Maria Costa','Jun']},{url:'#',creators:['Ana']}]}));
 const a=R[u]&&await R[u]();if(!a){s.statusCode=404;return s.end()}
 s.setHeader('content-type','text/html; charset=utf-8');s.end(a.body)}).listen(4555,()=>console.log('up',Object.keys(R).join(' ')));
