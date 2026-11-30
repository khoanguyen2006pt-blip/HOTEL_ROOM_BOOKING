import { useState } from 'react';
import { authService } from '../services/authService';
import type { Credentials, Registration, SessionUser } from '../api/authApi';
export function useAuth(){
  const [user,setUser]=useState<SessionUser|null>(()=>authService.current()),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const run=async(action:()=>Promise<SessionUser>)=>{setBusy(true);setError('');try{const next=await action();setUser(next);return next}catch(e){setError(e instanceof Error?e.message:'Có lỗi xảy ra.');throw e}finally{setBusy(false)}};
  return {user,busy,error,login:(data:Credentials)=>run(()=>authService.login(data)),register:(data:Registration)=>run(()=>authService.register(data)),logout:()=>{authService.logout();setUser(null)}};
}
