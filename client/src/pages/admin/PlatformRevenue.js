import React,{useEffect,useState} from "react";
import {apiRequest} from "../../utils/api";
import toast from "react-hot-toast";
const money=n=>Number(n||0).toLocaleString("vi-VN")+" đ";
export default function PlatformRevenue(){
 const [data,setData]=useState(null),[rate,setRate]=useState("2.5"),[month,setMonth]=useState(""),[type,setType]=useState(""),[method,setMethod]=useState(""),[error,setError]=useState("");
 async function load(){
  setError("");
  try{
   const r=await apiRequest("/api/v1/admin/platform-revenue?"+new URLSearchParams({month,type,method}));
   if(!r.success) throw new Error(r.message);
   setData(r.data);setRate(String(r.data.rateBps/100));
  }catch(e){setError(e.message);setData(null);}
 }
 useEffect(()=>{load();},[month,type,method]); // eslint-disable-line react-hooks/exhaustive-deps
 async function save(){
  if(rate.trim()==="" || !Number.isFinite(Number(rate)) || Number(rate)<0 || Number(rate)>5){toast.error("Phí từ 0 đến 5%");return;}
  try{const r=await apiRequest("/api/v1/admin/platform-fee",{method:"PUT",body:JSON.stringify({rateBps:Math.round(Number(rate)*100)})});
  if(!r.success) throw new Error(r.message);toast.success("Đã lưu phí cho đơn mới");await load();}catch(e){toast.error(e.message);}
 }
 const active=(data?.groups||[]).filter(g=>g._id.status!=="refunded");
 const sum=(key)=>active.reduce((a,g)=>a+g[key],0);
 return <div className="p-3">
 <h4>Doanh thu phí nền tảng</h4>
 <div className="alert alert-info">Hạch toán theo đơn đã xác nhận, trừ đơn đã xác nhận hoàn toàn bộ. Token thử nghiệm không phải tiền thật.</div>
 <div className="d-flex flex-wrap gap-2 mb-3 align-items-center">
 <label>Phí đơn mới (%) <input type="number" min="0" max="5" step=".01" value={rate} onChange={e=>setRate(e.target.value)}/></label>
 <button className="btn btn-primary" onClick={save}>Lưu phí</button>
 <input type="month" value={month} onChange={e=>setMonth(e.target.value)}/>
 <button className="btn btn-outline-secondary" onClick={()=>setMonth("")}>Mọi tháng</button>
 <select value={type} onChange={e=>setType(e.target.value)}><option value="">Mọi dịch vụ</option><option value="course">Khóa học</option><option value="session">Lịch hẹn</option><option value="retake">Học lại</option></select>
 <select value={method} onChange={e=>setMethod(e.target.value)}><option value="">Mọi phương thức</option><option value="metamask_token">MetaMask demo</option><option value="vnd_bank">Ngân hàng</option><option value="vnd_vietqr">VietQR</option></select>
 <button className="btn btn-outline-primary" onClick={load}>Làm mới</button></div>
 {error&&<div className="alert alert-danger">{error}</div>}
 {data&&<><div className="row g-2 mb-3">{[["Học phí gốc",money(sum("base"))],["Phí nền tảng",money(sum("fee"))],["Tổng thanh toán",money(sum("total"))],["Đơn chưa hoàn",sum("count")]].map(([k,v])=><div className="col-md-3" key={k}><div className="border rounded p-3"><small>{k}</small><h5>{v}</h5></div></div>)}</div>
 <h5>Phí theo dịch vụ</h5>{["course","session","retake"].map((k,i)=><div key={k}>{["Khóa học","Lịch hẹn","Học lại"][i]}: {money(active.filter(g=>g._id.type===k).reduce((a,g)=>a+g.fee,0))}</div>)}
 <h5 className="mt-3">200 đơn gần nhất trong bộ lọc</h5><div className="table-responsive"><table className="table table-sm"><thead><tr>{["Mã đơn","Dịch vụ","Phương thức","Học phí","Phí","Tổng","Trạng thái"].map(k=><th key={k}>{k}</th>)}</tr></thead><tbody>{data.orders.map(o=><tr key={o._id}><td>{o.orderCode}</td><td>{o.targetType}</td><td>{o.paymentMethod}</td><td>{money(o.baseAmountVnd)}</td><td>{money(o.platformFeeVnd)} ({o.platformFeeBps/100}%)</td><td>{money(o.amountVnd)}</td><td>{o.status}</td></tr>)}</tbody></table></div></>}
 </div>;
}
