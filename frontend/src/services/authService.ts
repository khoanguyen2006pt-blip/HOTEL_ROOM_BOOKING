import { authApi, type Credentials, type Registration, type SessionUser } from '../api/authApi';

const mockMode = import.meta.env.VITE_USE_MOCK_API !== 'false';
const demoUser: SessionUser = { id:'demo-guest',fullName:'Khách lưu trú',email:'guest@example.vn',phone:'',role:'customer' };
export const authService = {
  current() { const raw=localStorage.getItem('an.user'); return raw?JSON.parse(raw) as SessionUser:null; },
  async login(input:Credentials) {
    let session;
    if(mockMode){await new Promise(resolve=>setTimeout(resolve,400));session={accessToken:'demo-session',user:{...demoUser,email:input.email}}}
    else session=await authApi.login(input);
    localStorage.setItem('an.accessToken',session.accessToken);localStorage.setItem('an.user',JSON.stringify(session.user));return session.user;
  },
  async register(input:Registration) {
    let session;
    if(mockMode){await new Promise(resolve=>setTimeout(resolve,450));session={accessToken:'demo-session',user:{...demoUser,fullName:input.fullName,email:input.email,phone:input.phone}}}
    else session=await authApi.register(input);
    localStorage.setItem('an.accessToken',session.accessToken);localStorage.setItem('an.user',JSON.stringify(session.user));return session.user;
  },
  logout(){localStorage.removeItem('an.accessToken');localStorage.removeItem('an.user')},
};
