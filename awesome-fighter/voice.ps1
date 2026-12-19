Add-Type -AssemblyName System.Speech
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$synth.Rate = 1
$names = @{round1="Round one!";round2="Round two!";round3="Final round!";fight="Fight!";ko="Kay Oh!";time="Time up!";win="Victory!";lost="Defeat!";perfect="Perfect!";pulse="Pulse!";counter="Counter!";super="Overload!";select="Choose your fighter!";kite="Kite!";ballast="Ballast!";lux="Lux!";switch="Switch!"}
foreach ($id in $names.Keys) {
 $path=Join-Path (Get-Location).Path "public\voice\$id.wav"
 $synth.SetOutputToWaveFile($path)
 $synth.Speak($names[$id])
 $synth.SetOutputToNull()
}
$synth.Dispose()
