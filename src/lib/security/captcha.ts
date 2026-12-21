export function captchaConfigured() {
 return Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
}
export function captchaInput(form:FormData) {
 const enabled=captchaConfigured() || process.env.HOSTELHELP_CAPTCHA_REQUIRED==="true" || process.env.NODE_ENV==="production";
 if(!enabled)return {ok:true,token:undefined} as const;
 const token=form.get("cf-turnstile-response");
 if(!captchaConfigured()||typeof token!=="string"||!token||token.length>2048)return {ok:false,token:undefined} as const;
 return {ok:true,token} as const;
}
