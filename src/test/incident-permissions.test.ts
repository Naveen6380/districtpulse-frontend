import {describe,it,expect} from "vitest";
import {canReviewIncident} from "@/lib/auth";
import type {User} from "@/types";
const user=(role:User["role"],departmentId?:string)=>({id:"test",name:"Test",email:"test@example.org",designation:"Test",role,departmentId});
describe("incident correction access",()=>{
  it("keeps the collector read-only",()=>expect(canReviewIncident(user("collector"),"health")).toBe(false));
  it("allows only the assigned department officer",()=>{expect(canReviewIncident(user("department_officer","health"),"health")).toBe(true);expect(canReviewIncident(user("department_officer","pwd"),"health")).toBe(false);expect(canReviewIncident(user("department_officer"),"health")).toBe(false);});
});
