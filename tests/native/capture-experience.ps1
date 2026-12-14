param([string]$BuildDir,[string]$ProfileId,[int]$Phase)
$ErrorActionPreference="Stop"
$dir=$BuildDir
$exe=Join-Path $dir "experience.exe"
$log=Join-Path $dir ('capture-'+[guid]::NewGuid()+'.log')
$pi=[Diagnostics.ProcessStartInfo]::new()
$pi.FileName=$exe
$pi.UseShellExecute=$false
$pi.WindowStyle='Hidden'
$pi.EnvironmentVariables['WEBVIEW2_USER_DATA_FOLDER']=Join-Path $dir 'webview'
$pi.EnvironmentVariables['REALM_SMOKE_PROFILE']=$ProfileId
$pi.EnvironmentVariables['WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS']='--enable-logging --log-file="'+$log+'"'
Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition 'using System;using System.Runtime.InteropServices;public class RealmCapture {
 [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context); [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr hwnd,IntPtr dc,uint flags); [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hwnd,out Rect rect); [StructLayout(LayoutKind.Sequential)] public struct Rect { public int left,top,right,bottom; } }'
$p=[Diagnostics.Process]::Start($pi)
$done=@{}
try{
 $until=[DateTime]::Now.AddSeconds(65)
 while([DateTime]::Now -lt $until){
  Start-Sleep -Milliseconds 150
  if(!(Test-Path -LiteralPath $log)){continue}
  $lines=Get-Content -LiteralPath $log -Encoding UTF8 -Raw
  if(!$lines){continue}
  if($lines -match 'REALM_SCREEN_ERROR ([^"]+)'){throw $Matches[1]}
  foreach($name in @('hall','library','named','unnamed','observatory','mastery','forge','companion')){
   if($done[$name] -or !$lines.Contains("REALM_NATIVE_SCREEN $name")){continue}
   $p.Refresh()
   [void][RealmCapture]::SetThreadDpiAwarenessContext([IntPtr](-4))
   $rect=New-Object RealmCapture+Rect
   [void][RealmCapture]::GetWindowRect($p.MainWindowHandle,[ref]$rect)
   $bmp=[Drawing.Bitmap]::new($rect.right-$rect.left,$rect.bottom-$rect.top);$g=[Drawing.Graphics]::FromImage($bmp);$dc=$g.GetHdc()
   $ok=[RealmCapture]::PrintWindow($p.MainWindowHandle,$dc,2);$g.ReleaseHdc($dc)
   if(!$ok){throw 'PrintWindow failed'}
   $bmp.Save((Join-Path (Get-Location) "docs/living-library-143/$name.png"))
   $bmp.Dispose();$g.Dispose();$done[$name]=$true;Write-Output "Captured $name"
  }
  if($lines.Contains('REALM_SCREEN_DONE')){
    if($Phase -eq 1 -and $done.Count -ne 8){throw 'Missing captures'}
    Write-Output "Passed phase $Phase";return
  }
 }
 throw "No completion marker in $log"
}finally{if(!$p.HasExited){$p.Kill();$p.WaitForExit()}}

