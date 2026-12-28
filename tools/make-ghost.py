"""Builds public/ghost.webp + ghost-depth.png from art/apparition.png and public/lan.png.
Run from the project root: python tools/make-ghost.py"""
import cv2,numpy as np,os
S=2
src='art/apparition.png' if os.path.exists('art/apparition.png') else 'public/apparition.png'
a=cv2.imread(src,cv2.IMREAD_UNCHANGED)
h,w=a.shape[:2]
alpha=a[...,3].astype(np.float32)/255
# keep the main silhouette only, drop matte crumbs
n,lab,st,_=cv2.connectedComponentsWithStats((alpha>.35).astype(np.uint8))
keep=lab==1+np.argmax(st[1:,4])
alpha*=cv2.dilate(keep.astype(np.uint8),np.ones((3,3)))
# pull colour outward so no bright fringe is filtered in at the edge
core=cv2.erode((alpha>.9).astype(np.uint8),np.ones((3,3)))
_,labels=cv2.distanceTransformWithLabels(1-core,cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
ys,xs=np.nonzero(core);lut=np.zeros((labels.max()+1,2),int);lut[labels[ys,xs]]=np.c_[ys,xs]
rgb=a[...,:3][lut[labels][...,0],lut[labels][...,1]]
W,H=w*S,h*S
rgb=cv2.resize(rgb,(W,H),interpolation=cv2.INTER_LANCZOS4)
al=cv2.resize(alpha,(W,H),interpolation=cv2.INTER_CUBIC)
al=np.clip((cv2.GaussianBlur(al,(0,0),1.1)-.38)/.5,0,1)
blur=cv2.GaussianBlur(rgb,(0,0),1.6)
rgb=np.clip(rgb.astype(np.float32)*1.15-blur.astype(np.float32)*.15,0,255)
# close-up face, aligned on both eyes and the mouth
lan=cv2.imread('public/lan.png')
M=cv2.getAffineTransform(np.float32([[868,194],[1085,291],[850,490]]),np.float32([[431,154],[514,193],[425,268]])*S)
ref=cv2.cvtColor(np.uint8(rgb),cv2.COLOR_BGR2GRAY)
face=np.zeros((H,W),np.uint8);cv2.ellipse(face,(int(455*S),int(205*S)),(int(74*S),int(112*S)),25,0,360,255,-1)
lanMask=cv2.warpAffine(face,cv2.invertAffineTransform(M),(lan.shape[1],lan.shape[0]),flags=cv2.INTER_NEAREST)
inv=cv2.invertAffineTransform(M).astype(np.float32)
try:
 blurg=lambda g:cv2.GaussianBlur(g,(0,0),5)
 g=cv2.cvtColor(lan,cv2.COLOR_BGR2GRAY)
 cc,inv=cv2.findTransformECC(blurg(ref),blurg(g),inv,cv2.MOTION_AFFINE,(3,200,1e-6),lanMask,5)
 print('ecc',cc)
except cv2.error as e:print('ecc failed',e)
warp=cv2.warpAffine(lan,inv,(W,H),flags=cv2.INTER_AREA|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
m=np.zeros((H,W),np.float32);cv2.ellipse(m,(int(452*S),int(212*S)),(int(68*S),int(100*S)),25,0,360,1,-1)
m=cv2.GaussianBlur(m,(0,0),9*S)[...,None]
lo=lambda i:np.stack([cv2.GaussianBlur(i[...,c]*face,(0,0),40)/(cv2.GaussianBlur(face.astype(np.float32),(0,0),40)+1e-3) for c in range(3)],-1)
gain=np.clip((lo(rgb)+6)/(lo(warp)+6),.6,1.9)
gain[face==0]=1
rgb=rgb*(1-m)+np.clip(warp*cv2.GaussianBlur(gain,(0,0),12),0,255)*m
out=np.dstack([rgb,al*255]).clip(0,255).astype(np.uint8)
cv2.imwrite('public/ghost.webp',out,[cv2.IMWRITE_WEBP_QUALITY,88])
# depth: rounded body from the silhouette, then head, nose, hair and reaching arm
yy,xx=np.mgrid[0:h,0:w].astype(np.float32)
solid=(alpha>.5).astype(np.uint8)
d=cv2.distanceTransform(cv2.copyMakeBorder(solid,2,2,2,2,cv2.BORDER_CONSTANT),cv2.DIST_L2,5)[2:-2,2:-2]
z=.42*np.sqrt(np.clip(1-(1-np.clip(d/125,0,1))**2,0,1))
def blob(cx,cy,rx,ry,deg,v):
 r=np.deg2rad(deg);X=(xx-cx)*np.cos(r)+(yy-cy)*np.sin(r);Y=-(xx-cx)*np.sin(r)+(yy-cy)*np.cos(r)
 return v*np.sqrt(np.clip(1-(X/rx)**2-(Y/ry)**2,0,1))
z=np.maximum(z,blob(460,180,130,180,25,.60))
z+=blob(450,210,16,40,25,.07)
# the arm comes toward the viewer from the elbow to the fingertips
arm=np.zeros((h,w),np.float32)
for i in range(60):
 t=i/59;x=228+t*(280-228);y=490+t*(695-490)
 r=56+t*22
 arm=np.maximum(arm,((xx-x)**2+(yy-y)**2<r*r)*(.36+.24*t))
arm=cv2.GaussianBlur(arm*solid,(0,0),9)
z=np.maximum(z,arm)
z=cv2.GaussianBlur(z,(0,0),5)
cv2.imwrite('public/ghost-depth.png',cv2.resize(np.uint8(np.clip(z,0,1)*255),(w//2,h//2),interpolation=cv2.INTER_AREA))
bg=np.full((H,W,3),(70,60,45),np.float32)
sp=os.environ.get('PREVIEW')
if sp:
 c=bg*(1-out[...,3:]/255.)+out[...,:3]*(out[...,3:]/255.)
 cv2.imwrite(sp+'/head.png',c[0:900,300:1400]);cv2.imwrite(sp+'/depth.png',np.uint8(np.clip(z,0,1)*255))
