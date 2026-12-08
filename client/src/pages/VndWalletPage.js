import React,{useEffect,useState,useCallback,useRef} from "react";
import {apiRequest,getRoleFromToken} from "../utils/api";
const base="/api/v1/vnd-wallet";
const money=n=>Number(n||0).toLocaleString("vi-VN")+" đ";
export default function VndWalletPage(){
 const admin=getRoleFromToken()==="admin";
 const [data,setData]=useState(null),[amount,setAmount]=useState("500000"),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
 const lock=useRef(false);
 const load=useCallback(async()=>{try{const r=await apiRequest(base+(admin?"/admin":"/me"));if(r.success)setData(r.data);else setMessage(r.message);}catch(e){setMessage("Không kết nối được máy chủ");}},[admin]);
 useEffect(()=>{load();},[load]);
 async function act(path,body){if(lock.current)return;lock.current=true;setBusy(true);try{const r=await apiRequest(base+path,{method:"POST",body:JSON.stringify(body)});setMessage(r.success?"Giao dịch đã được ghi nhận":r.message);await load();}catch(e){setMessage("Không kết nối được máy chủ");}finally{lock.current=false;setBusy(false);}}
 const status={pending:"Chờ xác nhận",approved:"Thành công",rejected:"Từ chối"};
 return <main style={{maxWidth:900,margin:"32px auto",padding:24,fontFamily:"Arial"}}>
 <a href={admin?"/admin/dashboard":"/home"}>← Trang chủ</a><h1>{admin?"Duyệt nạp tiền":"Ví TutorBooking"}</h1><p> Môi trường thử nghiệm — không sử dụng tiền thật.</p>
 {message&&<p role="status">{message}</p>}<button onClick={load}>Làm mới</button>
 {!data?<p>Đang tải...</p>:admin?<table style={{width:"100%",marginTop:20}}><thead><tr><th>Mã sinh viên</th><th>Mã giao dịch</th><th>Số tiền</th><th>Thao tác</th></tr></thead><tbody>{data.flatMap(w=>w.transfers.filter(t=>t.status==="pending").map(t=><tr key={t._id}><td>{w._id}</td><td>{t._id}</td><td>{money(t.amount)}</td><td><button disabled={busy} onClick={()=>act("/admin/"+w._id+"/"+t._id,{status:"approved"})}>Duyệt</button> <button disabled={busy} onClick={()=>act("/admin/"+w._id+"/"+t._id,{status:"rejected"})}>Từ chối</button></td></tr>))}</tbody></table>:<>
 <section style={{background:"#163d70",color:"white",padding:24,borderRadius:16,marginTop:20}}><p>Số dư khả dụng</p><h2>{money(data.balance)}</h2><p>TutorBank: {money(data.bankBalance)}</p></section>
 <h2>Nạp tiền</h2><input type="number" min="10000" max="10000000" value={amount} onChange={e=>setAmount(e.target.value)}/><button disabled={busy} onClick={()=>act("/topup",{amount:Number(amount),requestId:Array.from(window.crypto.getRandomValues(new Uint8Array(12)),b=>b.toString(16).padStart(2,"0")).join("")})}>Chuyển khoản</button>
 <h2>Lịch sử giao dịch</h2><table style={{width:"100%"}}><thead><tr><th>Mã giao dịch</th><th>Số tiền</th><th>Trạng thái</th></tr></thead><tbody>{[...data.transfers].reverse().map(t=><tr key={t._id}><td>{t._id}</td><td>{money(t.amount)}</td><td>{status[t.status]}</td></tr>)}</tbody></table></>}
 </main>;
}
