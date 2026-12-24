using System;
using System.Reflection;
using System.Web.Script.Serialization;

class HostChecks {
    static void Main() {
        Type host = Assembly.LoadFrom("Piplo.exe").GetType("Piplo",true);
        MethodInfo safe=host.GetMethod("Safe",BindingFlags.Static|BindingFlags.NonPublic);
        foreach(string url in new[]{"https://example.org/", "http://localhost:8080/", "https://example.org/foo?x=2"})
            if(!(bool)safe.Invoke(null,new object[]{url}))throw new Exception(url);
        foreach(string url in new[]{"file:///tmp/index.html", "javascript:alert(1)", "https://user:password@example.org/", "data:text/plain,hi","",null})
            if((bool)safe.Invoke(null,new object[]{url}))throw new Exception(url);
        var filter = host.GetMethod("Filter",BindingFlags.Static|BindingFlags.NonPublic);
        foreach(var target in new[]{"doubleclick.net","AD.doubleclick.net.","google-analytics.com","cdn.hotjar.com"})
            if(!(bool)filter.Invoke(null,new object[]{"example.org",target}))throw new Exception(target);
        foreach(var target in new[]{"notdoubleclick.net","cdn.example.org","doubleclick.net.example.org"})
            if((bool)filter.Invoke(null,new object[]{"example.org",target}))throw new Exception(target);
        if((bool)filter.Invoke(null,new object[]{"hotjar.com","cdn.hotjar.com"}))throw new Exception("First-party asset blocked");
        var rules=(System.Collections.Generic.HashSet<string>)host.GetField("rules",BindingFlags.Static|BindingFlags.NonPublic).GetValue(null);
        if(rules.Count!=103306)throw new Exception("Unexpected list size: "+rules.Count);
        foreach(string entry in rules){
            string child="test."+entry;
            if(!(bool)filter.Invoke(null,new object[]{"safe.invalid",child}))throw new Exception("Missed "+entry);
            if((bool)filter.Invoke(null,new object[]{entry,child}))throw new Exception("Incorrect first-party match "+entry);
        }
        Console.WriteLine("Checked all "+rules.Count+" domain rules for a child host and first-party exception.");
        Type request=host.GetNestedType("Request");
        var payload = new JavaScriptSerializer().Deserialize("{\"op\":\"bounds\",\"id\":\"tab1\",\"on\":true,\"scale\":1.25}",request);
        if(!(bool)request.GetField("on").GetValue(payload)||(double)request.GetField("scale").GetValue(payload)!=1.25)
            throw new Exception("Request decoding failed");
        Console.WriteLine("Host URL, filtering checks and message decoding passed");
    }
}
