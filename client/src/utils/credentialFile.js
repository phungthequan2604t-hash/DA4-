import { API_BASE_URL } from "./api";
export async function downloadCredential(path) {
 const r=await fetch(API_BASE_URL+path,{headers:{Authorization:`Bearer ${localStorage.getItem("token")}`}});
 if(!r.ok)throw new Error("Không thể tải minh chứng");const blob=await r.blob();const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=(r.headers.get("Content-Disposition")||"").match(/filename="([^"]+)"/)?.[1]||"minh-chung";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
