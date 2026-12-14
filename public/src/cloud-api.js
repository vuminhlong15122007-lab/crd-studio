;(()=>{
 'use strict'
 // The only browser credential here is Supabase's publishable key. RLS is enforced by Postgres.
 const host='https://zkcfbwhyqvafeishycxw.supabase.co'
 const key='sb_publishable_p8QrDbJBWU5NgfW-OytTyQ_fKg6nTGm'

 const storage='crd-session-v1'
 // Non-deliverable identifiers for password auth. Ownership is the immutable user UUID.
 function identifier(value){
  const name=value.trim().toLowerCase()
  if(!/^[a-z0-9][a-z0-9_-]{2,31}$/.test(name))throw failure('Tên đăng nhập cần 3–32 ký tự, bắt đầu bằng chữ hoặc số, chỉ dùng a–z, 0–9, dấu gạch ngang hoặc gạch dưới.')
  return name+'@crd-studio.invalid'
 }
 const fields='id,name,version,updated_at'
 const failure=(message,code)=>Object.assign(new Error(message),{code})
 let active
 try{active=JSON.parse(sessionStorage.getItem(storage))}catch{}
 function remember(value){
  active=value
  try{if(value)sessionStorage.setItem(storage,JSON.stringify(value));else sessionStorage.removeItem(storage)}catch{}
  return value?.account||null
 }
 function accept(result){
  if(!result?.access_token||!result.user?.id)return null
  return remember({token:result.access_token,refresh:result.refresh_token,expires:Date.now()+result.expires_in*1000,
   account:{id:result.user.id,username:result.user.email.split('@')[0]}})
 }
 async function request(path,method='GET',body,token){
  if(!host.startsWith('https://'))throw failure('Dịch vụ yêu cầu HTTPS.')
  const headers={apikey:key,'Content-Type':'application/json'}
  if(token)headers.Authorization='Bearer '+token
  if(method!=='GET'&&path.startsWith('/rest/'))headers.Prefer='return=representation'
  let response
  try{
   response=await fetch(host+path,{method,body:body===undefined?undefined:JSON.stringify(body),headers,cache:'no-store',signal:AbortSignal.timeout(45000)})
  }catch{throw failure('Chưa kết nối được với máy chủ. Vui lòng kiểm tra mạng và thử lại.','NETWORK')}
  const result=await response.json().catch(()=>null)
  if(response.ok)return result
  const msg={
   invalid_credentials:'Tên đăng nhập hoặc mật khẩu chưa đúng.',
   weak_password:'Mật khẩu chưa đủ mạnh. Hãy dùng ít nhất 8 ký tự.',
   user_already_exists:'Tên đăng nhập đã được sử dụng. Hãy chọn tên khác.',
   email_address_invalid:'Tên đăng nhập không hợp lệ.',
   signup_disabled:'Tạm thời chưa thể đăng ký.',
   '23514':'Tên dự án hoặc dung lượng không hợp lệ. Giới hạn mỗi dự án là 16 MB.'
  }[result?.error_code||result?.code]
  if(response.status===401&&active?.token===token&&token)remember(null)
  throw failure(msg||(response.status===429?'Có quá nhiều yêu cầu. Hãy chờ một lát rồi thử lại.':response.status===401?'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.':response.status===413?'Tệp quá lớn để lưu.':'Không thể hoàn tất thao tác. Hãy thử lại sau.'),response.status)
 }
 let refreshing
 async function session(){
  if(!active)return null
  if(active.expires>Date.now()+60000)return active.account
  if(refreshing)return refreshing
  const previous=active
  refreshing=request('/auth/v1/token?grant_type=refresh_token','POST',{refresh_token:previous.refresh})
   .then(value=>active===previous?accept(value):active?.account||null)
   .catch(e=>{if(active===previous&&[400,401].includes(e.code))return remember(null);throw e})
   .finally(()=>{refreshing=null})
  return refreshing
 }
 async function query(params,method,body){
  if(!await session())throw failure('Vui lòng đăng nhập lại.',401)
  const token=active.token
  const result=await request('/rest/v1/crd_projects?'+params,method,body,token)
  if(!Array.isArray(result)||active?.token!==token)throw failure('Phiên làm việc đã thay đổi. Hãy tải lại danh sách.')
  return result
 }
 const where=(id,version)=>{
  if(!/^[0-9a-f-]{36}$/i.test(id)||!Number.isSafeInteger(version)||version<1)throw failure('Thông tin phiên bản không hợp lệ.')
  return '&id=eq.'+id+'&version=eq.'+version
 }
 function one(rows){
  if(!rows.length)throw failure('Dự án đã thay đổi hoặc bị xóa trên thiết bị khác. Hãy lưu bản sao trước khi mở lại.','CONFLICT')
  return rows[0]
 }
 window.CRDCloud={
  session,
  async login(username,password){return accept(await request('/auth/v1/token?grant_type=password','POST',{email:identifier(username),password}))},
  async signup(username,password){
   if(password.length<8)throw failure('Mật khẩu cần ít nhất 8 ký tự.')
   return accept(await request('/auth/v1/signup','POST',{email:identifier(username),password}))
  },
  async logout(){
   const token=active?.token
   remember(null)
   if(token)await request('/auth/v1/logout?scope=local','POST',undefined,token).catch(()=>{})
  },
  list:()=>query('select='+fields+'&order=updated_at.desc'),
  async get(id){return one(await query('select='+fields+',data&id=eq.'+encodeURIComponent(id)))},
  async save({id,name,version,data}){
   if(!name.trim()||name.length>120)throw failure('Nhập tên dự án dài từ 1 đến 120 ký tự.')
   if(new Blob([JSON.stringify(data)]).size>16777216)throw failure('Dự án vượt giới hạn 16 MB. Vui lòng lưu tệp .crd.')
   return one(await query('select='+fields+(id?where(id,version):''),id?'PATCH':'POST',{name:name.trim(),data}))
  },
  async remove(id,version){one(await query('select=id'+where(id,version),'DELETE'))}
 }
})()
