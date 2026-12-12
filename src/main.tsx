import { createSignal, createResource, createEffect, Show, For, onCleanup } from "solid-js";
import { render } from "solid-js/web";
import { Client } from "./api/client";
import "./style.css";
const api = new Client();
function App(){
 const [user,setUser]=createSignal("");
 const [username,setUsername]=createSignal("");
 const [password,setPassword]=createSignal("");
 const [display,setDisplay]=createSignal("");
 const [registering,setRegistering]=createSignal(false);
 const [community,setCommunity]=createSignal("");
 const [channel,setChannel]=createSignal("");
 const [draft,setDraft]=createSignal("");
 const [name,setName]=createSignal("");
 const [channelName,setChannelName]=createSignal("");
 const [invite,setInvite]=createSignal("");
 const [issued,setIssued]=createSignal("");
 const [error,setError]=createSignal("");
 const [busy,setBusy]=createSignal(false);
 const [communities,{refetch:refreshCommunities}]=createResource(user,()=>api.communities());
 const [channels,{refetch:refreshChannels}]=createResource(()=>user()&&community(),id=>api.channels(id));
 const [messages,{refetch:refreshMessages}]=createResource(()=>user()&&channel(),id=>api.messages(id));
 async function run(fn:()=>Promise<void>){
  if(busy())return;
  setBusy(true);setError("");
  try{await fn()}catch(e){setError(e instanceof Error?e.message:"通信に失敗しました")}finally{setBusy(false)}
 }
 function selectCommunity(id:string){setChannel("");setIssued("");setCommunity(id)}
 function reset(){api.clear();setUser("");setCommunity("");setChannel("");setDraft("");setIssued("");setInvite("")}
 const [connected,setConnected]=createSignal(false);
 createEffect(()=>{
  const actor=user(),ch=channel();
  setConnected(false);
  if(!actor||!ch)return;
  const controller=new AbortController();
  let retry:number|undefined;
  let delay=1000;
  const refresh=()=>{if(!controller.signal.aborted&&channel()===ch)void Promise.resolve(refreshMessages()).catch(()=>{})};
  async function connect(){
   try{
    await api.watch(ch,controller.signal,refresh,online=>{if(!controller.signal.aborted){setConnected(online);if(online)delay=1000}});
   }catch{if(!controller.signal.aborted)setConnected(false)}
   if(!controller.signal.aborted){retry=window.setTimeout(()=>void connect(),delay);delay=Math.min(delay*2,15000)}
  }
  void connect();
  onCleanup(()=>{controller.abort();if(retry!==undefined)window.clearTimeout(retry)});
 });
 return <main>
 <header><strong>RinSync</strong><Show when={user()}><button disabled={busy()} onClick={()=>run(async()=>{try{await api.logout()}finally{reset()}})}>ログアウト</button></Show></header>
 <Show when={error()}><p role="alert" class="error">{error()}</p></Show>
 <Show when={user()} fallback={<section class="login"><h1>{registering()?"アカウント登録":"ログイン"}</h1><form onSubmit={e=>{e.preventDefault();void run(async()=>{try{if(registering())await api.register(username(),display(),password());setUser(await api.login(username(),password()))}finally{setPassword("")}})}}>
 <label>ユーザー名<input required autocomplete="username" value={username()} onInput={e=>setUsername(e.currentTarget.value)}/></label>
 <Show when={registering()}><label>表示名<input required value={display()} onInput={e=>setDisplay(e.currentTarget.value)}/></label></Show>
 <label>パスワード<input required type="password" autocomplete={registering()?"new-password":"current-password"} value={password()} onInput={e=>setPassword(e.currentTarget.value)}/></label>
 <button disabled={busy()} type="submit">{registering()?"登録してログイン":"ログイン"}</button></form><button onClick={()=>setRegistering(!registering())}>{registering()?"ログインへ":"新規登録"}</button></section>}>
 <div class="workspace">
 <aside><h2>コミュニティ</h2><Show when={communities.error}><p role="alert">一覧取得失敗</p></Show><For each={communities.latest??[]}>{c=><button classList={{selected:community()===c.id}} onClick={()=>selectCommunity(c.id)}>{c.name}</button>}</For>
 <form onSubmit={e=>{e.preventDefault();void run(async()=>{const c=await api.createCommunity(name());setName("");await refreshCommunities();selectCommunity(c.id)})}}><input required placeholder="コミュニティ名" value={name()} onInput={e=>setName(e.currentTarget.value)}/><button disabled={busy()}>作成</button></form>
 <form onSubmit={e=>{e.preventDefault();void run(async()=>{const c=await api.join(invite());setInvite("");await refreshCommunities();selectCommunity(c.community_id)})}}><input required placeholder="招待トークン" value={invite()} onInput={e=>setInvite(e.currentTarget.value)}/><button disabled={busy()}>参加</button></form>
 </aside>
 <aside><h2>チャンネル</h2><Show when={community()}><Show when={channels.error}><p role="alert">取得失敗</p></Show><For each={channels.latest??[]}>{c=><button classList={{selected:channel()===c.id}} onClick={()=>{setDraft("");setChannel(c.id)}}># {c.name}</button>}</For>
 <form onSubmit={e=>{e.preventDefault();const id=community();void run(async()=>{const c=await api.createChannel(id,channelName());setChannelName("");if(community()===id){await refreshChannels();setChannel(c.id)}})}}><input required placeholder="チャンネル名" value={channelName()} onInput={e=>setChannelName(e.currentTarget.value)}/><button disabled={busy()}>作成</button></form>
 <button disabled={busy()} onClick={()=>{const id=community();void run(async()=>{const r=await api.invite(id);if(community()===id)setIssued(r.token)})}}>招待作成</button><Show when={issued()}><input readonly value={issued()} aria-label="招待トークン"/></Show>
 </Show></aside>
 <section class="chat"><Show when={channel()} fallback={<p>チャンネルを選択してください。</p>}><h2>メッセージ <small>{connected()?"接続中":"再接続中"}</small></h2><Show when={messages.error}><p role="alert">履歴の取得に失敗しました。</p></Show><div class="messages"><For each={[...(messages.latest??[])].reverse()}>{m=><article><small>{m.author} · {new Date(m.created_at).toLocaleString()}</small><p>{m.body}</p></article>}</For></div>
 <form onSubmit={e=>{e.preventDefault();const c=community(),ch=channel(),body=draft();void run(async()=>{await api.send(c,ch,body);if(channel()===ch){setDraft("");await refreshMessages()}})}}><textarea required placeholder="メッセージを入力" value={draft()} onInput={e=>setDraft(e.currentTarget.value)}/><button disabled={busy()}>送信</button></form></Show></section>
 </div></Show></main>
}
render(()=> <App/>,document.getElementById("root")!);
