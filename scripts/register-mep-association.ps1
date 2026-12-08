# Registers .mep → Metrika (current machine, current user) with yellow-M icon.
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path

$icon = Join-Path $root 'build\mep.ico'
$electron = Join-Path $root 'node_modules\electron\dist\electron.exe'
$installed = Join-Path ${env:LOCALAPPDATA} 'Programs\Metrika\Metrika.exe'
$progId = 'Metrika.mep'

if (-not (Test-Path $icon)) { throw "Missing icon: $icon" }

$exe = $null
$command = $null
if (Test-Path $installed) {
  $exe = $installed
  $command = "`"$exe`" `"%1`""
} elseif (Test-Path $electron) {
  $exe = $electron
  $command = "`"$electron`" `"$root`" `"%1`""
} else {
  throw 'Neither installed Metrika.exe nor local electron.exe found'
}

New-Item -Path "HKCU:\Software\Classes\.mep" -Force | Out-Null
Set-ItemProperty -Path "HKCU:\Software\Classes\.mep" -Name '(default)' -Value $progId
New-Item -Path "HKCU:\Software\Classes\.mep\OpenWithProgids" -Force | Out-Null
New-ItemProperty -Path "HKCU:\Software\Classes\.mep\OpenWithProgids" -Name $progId -PropertyType String -Value '' -Force | Out-Null

New-Item -Path "HKCU:\Software\Classes\$progId" -Force | Out-Null
Set-ItemProperty -Path "HKCU:\Software\Classes\$progId" -Name '(default)' -Value 'Metrika external processing'
New-Item -Path "HKCU:\Software\Classes\$progId\DefaultIcon" -Force | Out-Null
Set-ItemProperty -Path "HKCU:\Software\Classes\$progId\DefaultIcon" -Name '(default)' -Value "$icon,0"
New-Item -Path "HKCU:\Software\Classes\$progId\shell\open\command" -Force | Out-Null
Set-ItemProperty -Path "HKCU:\Software\Classes\$progId\shell\open\command" -Name '(default)' -Value $command

# Explorer icon cache nudge
Add-Type -Namespace Win32 -Name Native -MemberDefinition @'
  [System.Runtime.InteropServices.DllImport("shell32.dll")]
  public static extern void SHChangeNotify(int wEventId, uint uFlags, System.IntPtr dwItem1, System.IntPtr dwItem2);
'@
[Win32.Native]::SHChangeNotify(0x8000000, 0x1000, [IntPtr]::Zero, [IntPtr]::Zero)

Write-Host "Registered .mep → $command"
Write-Host "Icon: $icon"
