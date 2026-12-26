# Cuts the front page's recipe into one looping clip a step, framed as the page shows it.
import re,html,json,subprocess,urllib.request
p=urllib.request.urlopen(urllib.request.Request('https://cookwithsalt.com/',headers={'user-agent':'Mozilla/5.0'})).read().decode()
src=html.unescape(re.search(r'data-stream="([^"]+)"',p)[1])
steps=[(float(a),float(b)) for a,b in re.findall(r'data-from="([\d.]+)" data-to="([\d.]+)"',p)]
subprocess.run(['ffmpeg','-v','error','-y','-i',src,'-map','0:v:0','-map','0:a:0?','-c','copy','all.mp4'],check=True)
info=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json','all.mp4']))['streams']
v=next(s for s in info if s['codec_type']=='video'); w,h=v['width'],v['height']; m=min(w,h); side=int(m/1.5)//2*2
print(w,h,v['r_frame_rate'],side,steps,flush=True)
crop=f"crop={side}:{side}:{(w-side)//2}:{(h+m)//2-side}"
for i,(a,b) in enumerate(steps,1):
    subprocess.run(['ffmpeg','-v','error','-y','-i','all.mp4','-ss',str(a),'-t',f'{b-a-.04:.2f}','-vf',crop,'-c:v','libx264','-profile:v','high','-pix_fmt','yuv420p','-crf','23','-preset','slow','-g','48','-c:a','aac','-b:a','96k','-movflags','+faststart',f'out/step-{i}.mp4'],check=True)
    subprocess.run(['ffmpeg','-v','error','-y','-i',f'out/step-{i}.mp4','-frames:v','1','-q:v','4',f'out/step-{i}.jpg'],check=True)
