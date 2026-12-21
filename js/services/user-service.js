export async function manageUsers(client,body){
 const {data,error}=await client.functions.invoke("manage-users",{body});
 if(error){let code;try{code=(await error.context.json()).error;}catch{}throw Error(code||"operation_failed");}
 if(!data||data.error)throw Error(data?.error||"operation_failed");
 return data;
}
