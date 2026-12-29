"""Builds public/lan-body.webp, lan-head.webp and lan-depth.png: the portrait art/lan-portrait.png
joined to the gown, arms and feet of art/apparition.png.
Run from the project root: python tools/make-lan.py depth.onnx [preview folder]
depth.onnx is Depth Anything V2 Small (huggingface.co/onnx-community/depth-anything-v2-small)."""
import cv2,numpy as np,sys
K=3                        # working pixels per source pixel
s,cx,cy=.335,428.,340.     # portrait scale; where its collar notch lands on the body
W,H=887,1774
G=lambda i,r:cv2.GaussianBlur(i,(0,0),r)
step=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def clean(img,lo,hi):
 """Pull colour out from the solid core, so no background colour is left in the edge."""
 al=img[...,3].astype(np.float32)/255
 n,lab,st,_=cv2.connectedComponentsWithStats((al>.3).astype(np.uint8))
 al=al*cv2.dilate((lab==1+np.argmax(st[1:,4])).astype(np.uint8),np.ones((3,3)))
 core=cv2.erode((al>.93).astype(np.uint8),np.ones((3,3)))
 _,l=cv2.distanceTransformWithLabels(1-core,cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
 y,x=np.nonzero(core);lut=np.zeros((l.max()+1,2),int);lut[l[y,x]]=np.c_[y,x]
 rgb=img[...,:3][lut[l][...,0],lut[l][...,1]].astype(np.float32)
 return rgb,np.clip((al-lo)/(hi-lo),0,1)
size=(W*K,H*K)
body,ba=clean(cv2.imread('art/apparition.png',-1),.2,.9)
body=np.clip(cv2.resize(body,size,interpolation=cv2.INTER_CUBIC),0,255);ba=np.clip(cv2.resize(ba,size,interpolation=cv2.INTER_CUBIC),0,1)
face,fa=clean(cv2.imread('art/lan-portrait.png',-1),.25,.95)
A=np.float32([[s*K,0,(cx-566*s)*K],[0,s*K,(cy-972*s)*K]])
warp=lambda i:cv2.warpAffine(i,A,size,flags=cv2.INTER_CUBIC)
py,px=np.mgrid[0:face.shape[0],0:face.shape[1]].astype(np.float32)
weight=step(0,130,px)*step(1060,930,px)
weight=1-(1-weight)*step(900,970,py)
# the lower edge breaks up strand by strand, so the hair runs on into the body's hair
rng=np.random.default_rng(4);jag=np.zeros(face.shape[1])
for r,k in ((3,60),(9,70),(40,60)):
 n=cv2.GaussianBlur(rng.normal(size=(1,face.shape[1])).astype(np.float32),(0,0),r)[0];jag+=k*n/n.std()
weight*=step(1470,1330,py+np.clip(jag,-20,330)[None]+60)
P=warp(face);pa=np.clip(warp(fa),0,1);m=np.clip(warp(weight),0,1)
yy,xx=np.mgrid[0:H*K,0:W*K].astype(np.float32)/K
# lower the shoulders to the portrait's shoulder line, then drop the old head
bend=lambda i:cv2.remap(i,np.float32(xx*K),np.float32((yy-40*step(520,335,yy))*K),cv2.INTER_LINEAR)
body,ba=bend(body),bend(ba)
ba=ba*step(330,341,yy+.0)
gown=lambda i,a:(a>.98)&(i.mean(-1)>60)
both=gown(P,pa)&gown(body,ba)&(yy>370)&(yy<470)
for c in range(3):
 u,v=body[...,c][both],P[...,c][both];
 g=v.mean()/u.mean()*.93
 body[...,c]*=g
top=pa*m;under=ba*(1-top);alpha=top+under
rgb=(P*top[...,None]+body*under[...,None])/np.maximum(alpha,1e-3)[...,None]
fill=alpha<.02;rgb[fill]=(P*(m[...,None])+body*(1-m[...,None]))[fill]
rgb=np.clip(rgb,0,255)
full=np.dstack([rgb,alpha*255]).clip(0,255).astype(np.uint8)
out=cv2.resize(full,(W*2,H*2),interpolation=cv2.INTER_AREA)
cv2.imwrite('public/lan-body.webp',out,[cv2.IMWRITE_WEBP_QUALITY,86])
# x 208..648, y 0..440 at full detail, for close-ups
cv2.imwrite('public/lan-head.webp',full[0:440*K,208*K:648*K],[cv2.IMWRITE_WEBP_QUALITY,88])
# depth
import onnxruntime as ort
net=ort.InferenceSession(sys.argv[1],providers=['CPUExecutionProvider'])
def depth(img,w,h):
 i=cv2.cvtColor(cv2.resize(img,(w,h),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2RGB)/255.
 i=((i-[.485,.456,.406])/[.229,.224,.225]).transpose(2,0,1)[None].astype(np.float32)
 return net.run(None,{net.get_inputs()[0].name:i})[0].squeeze()
flat=(rgb*alpha[...,None]+22*(1-alpha[...,None])).astype(np.uint8)
f=cv2.resize(depth(flat[0:440*K,208*K:648*K],770,770),(440,440),interpolation=cv2.INTER_CUBIC)
solid=cv2.resize(alpha,(W,H),interpolation=cv2.INTER_AREA)
f=(f-np.percentile(f[60:270,130:310],1))/np.ptp(np.percentile(f[60:270,130:310],[1,99.8]))
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
d=cv2.distanceTransform(cv2.copyMakeBorder((solid>.5).astype(np.uint8),2,2,2,2,cv2.BORDER_CONSTANT),cv2.DIST_L2,5)[2:-2,2:-2]
z=.42*np.sqrt(np.clip(1-(1-np.clip(d/125,0,1))**2,0,1))
# the arm comes toward the viewer from the elbow to the fingertips
arm=np.zeros((H,W),np.float32)
for i in range(60):
 k=i/59;x=228+k*52;y=490+k*205;r=56+k*22
 arm=np.maximum(arm,((xx-x)**2+(yy-y)**2<r*r)*(.36+.24*k))
z=G(np.maximum(z,G((arm*(solid>.5)).astype(np.float32),9)),5)
head=np.zeros((H,W),np.float32);head[:440,208:648]=.2+.45*np.clip(G(np.float32(f),1.2),0,1.05)
m=step(1.25,.8,np.hypot((xx-428)/118,(yy-150)/150))
z=z*(1-m)+np.maximum(head,.12)*m
cv2.imwrite('public/lan-depth.png',np.uint8(np.clip(z,0,1)*255))
if len(sys.argv)>2:
 q=sys.argv[2]
 bg=lambda a,c:(a[...,:3]*(a[...,3:]/255.)+c*(1-a[...,3:]/255.)).astype(np.uint8)
 cv2.imwrite(q+'/k1.png',np.hstack([cv2.resize(bg(full,50),(W,H),interpolation=cv2.INTER_AREA),cv2.cvtColor(np.uint8(np.clip(z,0,1)*255),cv2.COLOR_GRAY2BGR)]))
 cv2.imwrite(q+'/k2.png',bg(full,50)[0:560*K,130*K:740*K])
