function n(i){return i.permissions.includes("units:read")?"/admin/units":i.permissions.includes("enquiries:read")?"/admin/enquiries":"/admin/account/password"}export{n as landingRoute};
