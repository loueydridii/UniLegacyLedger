package main

import (
 "encoding/hex"
 "encoding/json"
 "fmt"
 "strings"
 "github.com/hyperledger/fabric-contract-api-go/v2/contractapi"
 "github.com/hyperledger/fabric-chaincode-go/v2/shim"
)

type txContext = contractapi.TransactionContextInterface
type ContributionContract struct { contractapi.Contract }
type CredentialContract struct { contractapi.Contract }
type GovernanceContract struct { contractapi.Contract }

type Contribution struct {
 ContributionID string `json:"contributionId"`
 ProjectID string `json:"projectId"`
 Version int `json:"version"`
 StudentID string `json:"studentId"`
 UniversityID string `json:"universityId"`
 Description string `json:"description"`
 EvidenceURL string `json:"evidenceUrl"`
 EvidenceHash string `json:"evidenceHash"`
 ClaimedSkills []string `json:"claimedSkills"`
 SupervisorID string `json:"supervisorId"`
 Status string `json:"status"`
 VerifiedSkills []string `json:"verifiedSkills"`
 Endorsed bool `json:"endorsed"`
}
type Credential struct {
 CredentialID string `json:"credentialId"`
 ContributionID string `json:"contributionId"`
 StudentID string `json:"studentId"`
 ProjectID string `json:"projectId"`
 Version int `json:"version"`
 Skill string `json:"skill"`
 Issuer string `json:"issuer"`
 Revoked bool `json:"revoked"`
}

func recordKey(kind,id string)(string,error){
 if strings.TrimSpace(id)=="" {return "",fmt.Errorf("missing required %s id",kind)}
 return shim.CreateCompositeKey(kind,[]string{id})
}
func lookup[T any](ctx txContext,kind,id string)(*T,error){
 key,err:=recordKey(kind,id); if err!=nil{return nil,err}
 b,err:=ctx.GetStub().GetState(key); if err!=nil||b==nil{return nil,err}
 var v T; if err=json.Unmarshal(b,&v);err!=nil{return nil,err};return &v,nil
}
func requireRecord[T any](ctx txContext,kind,id string)(*T,error){
 v,err:=lookup[T](ctx,kind,id);if err==nil&&v==nil{err=fmt.Errorf("%s '%s' does not exist",kind,id)};return v,err
}
func save[T any](ctx txContext,kind,id string,v *T,create bool)(*T,error){
 key,err:=recordKey(kind,id);if err!=nil{return nil,err}
 if create{existing,err:=ctx.GetStub().GetState(key);if err!=nil{return nil,err};if existing!=nil{return nil,fmt.Errorf("%s already exists",kind)}}
 b,err:=json.Marshal(v);if err!=nil{return nil,err};return v,ctx.GetStub().PutState(key,b)
}
func contains(values []string,s string)bool{for _,v:=range values{if v==s{return true}};return false}
func skills(raw string)([]string,error){
 var values []string
 if json.Unmarshal([]byte(raw),&values)!=nil||values==nil{return nil,fmt.Errorf("invalid skill list")}
 seen:=map[string]bool{};for i,s:=range values{s=strings.TrimSpace(s);if s==""||seen[s]{return nil,fmt.Errorf("invalid empty or duplicate skill")};values[i]=s;seen[s]=true};return values,nil
}

func (c *ContributionContract) RegisterContribution(ctx txContext,id,projectID string,version int,description,url,digest,claimed,supervisor string)(*Contribution,error){
 caller,err:=RequireRole(ctx,RoleStudent);if err!=nil{return nil,err}
 if _,err=member(ctx,caller.MSPID);err!=nil{return nil,err}
 pc:=new(ProjectContract);head,err:=pc.GetProject(ctx,projectID);if err!=nil{return nil,err}
 p,err:=pc.GetProjectVersion(ctx,projectID,version);if err!=nil{return nil,err}
 if head.RetractedAt!=""||p.ApprovalStatus!=StatusApproved{return nil,fmt.Errorf("invalid project: active, approved version required")}
 h,err:=hex.DecodeString(digest);if err!=nil||len(h)!=32||strings.TrimSpace(description)==""||strings.TrimSpace(url)==""||strings.TrimSpace(supervisor)==""{return nil,fmt.Errorf("invalid contribution evidence or supervisor")}
 claimedSkills,err:=skills(claimed);if err!=nil{return nil,err}
 return save(ctx,"contribution",id,&Contribution{ContributionID:id,ProjectID:projectID,Version:version,StudentID:caller.UserID,UniversityID:caller.MSPID,Description:description,EvidenceURL:url,EvidenceHash:strings.ToLower(digest),ClaimedSkills:claimedSkills,SupervisorID:supervisor,Status:StatusPending,VerifiedSkills:[]string{}},true)
}
func (c *ContributionContract) GetContribution(ctx txContext,id string)(*Contribution,error){return requireRecord[Contribution](ctx,"contribution",id)}
func (c *ContributionContract) EvaluateContribution(ctx txContext,id,decision,verified string)(*Contribution,error){
 caller,err:=RequireRole(ctx,RoleSupervisor);if err!=nil{return nil,err}
 v,err:=c.GetContribution(ctx,id);if err!=nil{return nil,err}
 if caller.MSPID!=v.UniversityID||caller.UserID!=v.SupervisorID{return nil,fmt.Errorf("access denied: assigned supervisor required")}
 if _,err=member(ctx,caller.MSPID);err!=nil{return nil,err}
 if v.Status!=StatusPending||(decision!=StatusApproved&&decision!=StatusRejected){return nil,fmt.Errorf("invalid review transition")}
 checked,err:=skills(verified);if err!=nil{return nil,err};if decision==StatusRejected&&len(checked)>0{return nil,fmt.Errorf("invalid skills on rejected contribution")}
 for _,s:=range checked{if !contains(v.ClaimedSkills,s){return nil,fmt.Errorf("invalid unclaimed skill")}}
 v.Status=decision;v.VerifiedSkills=checked;return save(ctx,"contribution",id,v,false)
}
func university(ctx txContext)(*CallerIdentity,error){a,e:=RequireRole(ctx,"university");if e!=nil{return nil,e};_,e=member(ctx,a.MSPID);return a,e}
func (c *ContributionContract) EndorseContribution(ctx txContext,id string)(*Contribution,error){
 a,e:=university(ctx);if e!=nil{return nil,e};v,e:=c.GetContribution(ctx,id);if e!=nil{return nil,e}
 if a.MSPID!=v.UniversityID{return nil,fmt.Errorf("access denied: responsible university required")};if v.Status!=StatusApproved||v.Endorsed{return nil,fmt.Errorf("invalid endorsement transition")}
 v.Endorsed=true;return save(ctx,"contribution",id,v,false)
}
func (c *CredentialContract) IssueCredential(ctx txContext,id,contributionID,skill string)(*Credential,error){
 a,e:=university(ctx);if e!=nil{return nil,e};v,e:=new(ContributionContract).GetContribution(ctx,contributionID);if e!=nil{return nil,e}
 if a.MSPID!=v.UniversityID{return nil,fmt.Errorf("access denied: issuing university required")}
 if !v.Endorsed||v.Status!=StatusApproved||!contains(v.VerifiedSkills,skill){return nil,fmt.Errorf("invalid evidence for credential")}
 return save(ctx,"credential",id,&Credential{CredentialID:id,ContributionID:contributionID,StudentID:v.StudentID,ProjectID:v.ProjectID,Version:v.Version,Skill:skill,Issuer:a.MSPID},true)
}
func (c *CredentialContract) VerifyCredential(ctx txContext,id string)(*Credential,error){return requireRecord[Credential](ctx,"credential",id)}
func (c *CredentialContract) RevokeCredential(ctx txContext,id string)(*Credential,error){
 a,e:=RequireRole(ctx,"university");if e!=nil{return nil,e};v,e:=c.VerifyCredential(ctx,id);if e!=nil{return nil,e}
 if v.Issuer!=a.MSPID{return nil,fmt.Errorf("access denied: original issuer required")};if v.Revoked{return nil,fmt.Errorf("invalid repeated revocation")}
 v.Revoked=true;return save(ctx,"credential",id,v,false)
}
