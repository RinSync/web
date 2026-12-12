export type Community = {id:string; name:string; role:string};
export type Channel = {id:string; name:string};
export type Message = {id:string; author:string; body:string; created_at:string};
export class APIError extends Error {
 constructor(public status:number, message:string){super(message)}
}
export class Client {
 private token = "";
 async request<T>(path:string, body?:unknown):Promise<T>{
  const headers = new Headers({Accept:"application/json"});
  if(this.token) headers.set("Authorization","Bearer "+this.token);
  if(body!==undefined) headers.set("Content-Type","application/json");
  const response = await fetch("/api/v1/"+path,{method:body===undefined?"GET":"POST",headers,body:body===undefined?undefined:JSON.stringify(body),redirect:"error",credentials:"omit",cache:"no-store",signal:AbortSignal.timeout(15000)});
  if(!response.ok){const result=await response.json().catch(()=>({}));throw new APIError(response.status,typeof result.error==="string"?result.error:"HTTP "+response.status)}
  return response.status===204?undefined as T:await response.json() as T;
 }
 register(username:string,display_name:string,password:string){return this.request<{id:string}>("register",{username,display_name,password})}
 async login(username:string,password:string){const r=await this.request<{token:string;user_id:string}>("login",{username,password});this.token=r.token;return r.user_id}
 async logout(){try{await this.request("logout",{})}finally{this.token=""}}
 clear(){this.token=""}
 async watch(channel:string,signal:AbortSignal,onChange:()=>void,onStatus:(online:boolean)=>void){
  if(!this.token)throw new APIError(401,"unauthorized");
  const response=await fetch("/api/v1/events?channel_id="+encodeURIComponent(channel),{headers:{Authorization:"Bearer "+this.token,Accept:"text/event-stream"},signal,redirect:"error",cache:"no-store",credentials:"omit"});
  if(!response.ok)throw new APIError(response.status,"stream unavailable");
  if(!response.body||!response.headers.get("Content-Type")?.startsWith("text/event-stream"))throw new Error("invalid event stream");
  const reader=response.body.getReader();
  const decoder=new TextDecoder();
  let pending="";
  try{
   for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    pending+=decoder.decode(value,{stream:true});
    if(pending.length>65536)throw new Error("event frame too large");
    let boundary:number;
    while((boundary=pending.indexOf("\n\n"))>=0){
     const frame=pending.slice(0,boundary);
     pending=pending.slice(boundary+2);
     if(!frame.startsWith("data: "))continue;
     const event=JSON.parse(frame.slice(6));
     if(event.type==="ready"){onStatus(true);onChange()}
     else if(event.type==="changed")onChange();
     else if(event.type==="heartbeat")onChange();
    }
   }
  }finally{await reader.cancel().catch(()=>{});reader.releaseLock();onStatus(false)}
 }
 communities(){return this.request<Community[]>("communities")}
 channels(id:string){return this.request<Channel[]>("channels?community_id="+encodeURIComponent(id))}
 messages(id:string){return this.request<Message[]>("messages?channel_id="+encodeURIComponent(id))}
 createCommunity(name:string){return this.request<{id:string}>("communities",{name})}
 createChannel(community_id:string,name:string){return this.request<{id:string}>("channels",{community_id,name})}
 send(community_id:string,channel_id:string,body:string){return this.request<{id:string}>("messages",{community_id,channel_id,body})}
 invite(community_id:string){return this.request<{token:string}>("invites",{community_id,uses:10,ttl_seconds:86400})}
 join(token:string){return this.request<{community_id:string}>("invites/join",{token})}
}
