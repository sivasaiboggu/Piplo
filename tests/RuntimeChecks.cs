// Compiled only into the CI harness, never into the installed browser.
using System;
using System.IO;
using System.Windows.Forms;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;

internal partial class Piplo {
    static async Task Until(Func<bool> predicate,string description){
        for(int i=0;i<300;i++){if(predicate())return;await Task.Delay(100);}
        throw new Exception("Timed out waiting for "+description);
    }
    async Task Smoke(){
        await Until(()=>chrome.CoreWebView2!=null&&chrome.CoreWebView2.Source==Home,"trusted shell");
        var folder=Path.Combine(Application.StartupPath,"runtime-fixture");
        Directory.CreateDirectory(folder);
        rules.Add("tracker.invalid");
        File.WriteAllText(Path.Combine(folder,"index.html"),
            "<title>Fixture</title><input aria-label='City'><p>Readable page</p><img src='https://tracker.invalid/test.png'>");
        foreach(bool isolated in new[]{false,true}){
            string id=isolated?"isolated":"normal";
            // Reserve a non-routable initial target. Map the actual fixture inside this WebView.
            Open(id,"http://127.0.0.1:1/",isolated);
            await Until(()=>pages.ContainsKey(id)&&pages[id].ready,"tab startup");
            var page=pages[id];var c=page.core;
            if(c.Settings.IsWebMessageEnabled||c.Settings.AreHostObjectsAllowed)throw new Exception("Bridge exposed");
            if(c.Profile.IsInPrivateModeEnabled!=isolated)throw new Exception("Wrong profile");
            c.SetVirtualHostNameToFolderMapping("fixture.invalid",folder,CoreWebView2HostResourceAccessKind.Deny);
            const string url="https://fixture.invalid/index.html";
            ProcessRequest(new Request{op="bounds",id=id,on=true,x=5,y=100,w=620,h=320,scale=1});
            c.NavigationCompleted+=(s,e)=>Console.WriteLine("Navigation "+id+" "+c.Source+" "+e.WebErrorStatus+" "+page.count);
            c.WebResourceRequested+=(s,e)=>Console.WriteLine("Fixture "+e.Request.Uri+" "+e.ResourceContext);
            await Task.Delay(300);
            c.Navigate(url);
            await Until(()=>c.Source==url&&!page.loading&&c.DocumentTitle=="Fixture","fixture navigation "+id);
            await Until(()=>page.count>0,"tracker filter "+id);
            if(!(await Excerpt(page,url)).Contains("Readable page"))throw new Exception("Capture failed");
            if(await c.ExecuteScriptAsync("localStorage.getItem('site')")!="null"&&isolated)
                throw new Exception("Cross-profile storage");
            if(isolated){
                if(await c.ExecuteScriptAsync("document.cookie.includes('piplo_fixture=normal')")!="false")
                    throw new Exception("Cross-profile cookie");
                if(await c.ExecuteScriptAsync("navigator.hardwareConcurrency===undefined && HTMLCanvasElement.prototype.toDataURL===undefined")!="true")
                    throw new Exception("Isolation script missing");
            }else{
                if(await c.ExecuteScriptAsync("document.cookie='piplo_fixture=normal; Secure; SameSite=Lax'; document.cookie.includes('piplo_fixture=normal')")!="true")
                    throw new Exception("Cookie fixture unavailable");
                bool blocked=false;
                page.pilotUrl=url;
                c.NavigationStarting+=(s,e)=>{if(e.Uri==url+"?redirect")blocked=e.Cancel;};
                c.Navigate(url+"?redirect");
                await Until(()=>blocked,"unapproved Pilot navigation to be cancelled");
                if(c.Source!=url)throw new Exception("Destination changed");
                ProcessRequest(new Request{op="releasePilot",id=id});
                if(page.pilotUrl!=null)throw new Exception("Pilot lock still held");
            }
            await c.ExecuteScriptAsync("localStorage.setItem('site','normal')");
            // Drive the installed shell and its real message bridge, including
            // the modal that temporarily hides the underlying page control.
            var shell=chrome.CoreWebView2;
            var setup="(()=>{const t=active();live.delete(t.id);t.id='"+id+"';space().current=t.id;"+
                "t.url='"+url+"';live.add(t.id);Object.assign(runtime(t),{loading:false,revision:"+page.revision+"});"+
                "panel='pilot';draw();const input=document.querySelector('[data-entry=plan]');"+
                "input.value='fill city with Pune';input.dispatchEvent(new Event('input',{bubbles:true}));"+
                "document.querySelector('[data-lab=preview]').click();document.querySelector('[data-lab=start]').click();"+
                "return document.querySelector('#confirm').open})()";
            if(await shell.ExecuteScriptAsync(setup)!="true")throw new Exception("Missing Pilot review");
            if(await c.ExecuteScriptAsync("document.querySelector('input').value.length")!="0")throw new Exception("Draft before approval");
            await shell.ExecuteScriptAsync("document.querySelector('#confirm [value=yes]').click()");
            for(int i=0;i<50;i++){
                if(await c.ExecuteScriptAsync("document.querySelector('input').value==='Pune'")=="true")break;
                await Task.Delay(100);
            }
            if(await c.ExecuteScriptAsync("document.querySelector('input').value==='Pune'")!="true"){
                Console.WriteLine(await shell.ExecuteScriptAsync("document.querySelector('.labStatus')?.textContent"));
                throw new Exception("Draft not inserted");
            }
            if(!isolated&&Environment.GetEnvironmentVariable("PIPLO_TEST_OLLAMA")=="1"){
                await shell.ExecuteScriptAsync("state.model='smollm2:135m'; startBrief(active(),true,'What two words appear on this page?')");
                for(int i=0;i<950;i++){
                    if(await shell.ExecuteScriptAsync("!session(active()).pending")=="true")break;
                    await Task.Delay(100);
                }
                if(await shell.ExecuteScriptAsync("!session(active()).pending && !!session(active()).body && !session(active()).body.startsWith('Check that Ollama')")!="true")
                    throw new Exception("No local model answer");
                Console.WriteLine("PASS installed shell to Ollama and back with fixture excerpt");
            }
            if(!isolated){
                string output=Path.Combine(folder,"sample.txt");
                if(File.Exists(output))File.Delete(output);
                bool complete=false;
                c.DownloadStarting+=(sender,e)=>{
                    e.ResultFilePath=output;e.Handled=true;
                    var download=e.DownloadOperation;
                    download.StateChanged+=(s,ev)=>{complete=download.State==CoreWebView2DownloadState.Completed;};
                    complete=download.State==CoreWebView2DownloadState.Completed;
                };
                await c.ExecuteScriptAsync("(()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['Piplo']));a.download='sample.txt';document.body.append(a);a.click()})()");
                await Until(()=>complete&&File.Exists(output),"download");
                if(File.ReadAllText(output)!="Piplo")throw new Exception("Download content changed");
            }
            ProcessRequest(new Request{op="close",id=id});
        }
        Console.WriteLine("PASS WebView2 shell, tracker filtering, capture, reviewed draft, download and isolated profiles");
    }
    public static void Check(){
        Application.EnableVisualStyles();
        var test=new Piplo(false);
        Environment.ExitCode=1;
        test.Shown+=async (s,e)=>{
            try{await test.Smoke();Environment.ExitCode=0;}
            catch(Exception ex){Console.Error.WriteLine(ex);}
            finally{test.Close();}
        };
        Application.Run(test);
    }
}
class RuntimeChecks {
    [STAThread] static void Main(){Piplo.Check();}
}
