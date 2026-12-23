# The globe's last step (FINAL_FS) as numbers, and other ways of showing the same light.
import numpy as np
IN=np.array([[0.842479062253094,0.0784335999999992,0.0792237451477643],[0.0423282422610123,0.878468636469772,0.0791661274605434],[0.0423756549057051,0.0784336,0.879142973793104]])
OUT=np.array([[1.19687900512017,-0.0980208811401368,-0.0990297440797205],[-0.0528968517574562,1.15190312990417,-0.0989611768448433],[-0.0529716355144438,-0.0980434501171241,1.15107367264116]])
LUM=np.array([0.2126,0.7152,0.0722])
def sig(x):
    x2=x*x; x4=x2*x2; return 15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+0.4298*x2+0.1191*x-0.00232
def enc(c): c=np.clip(c,0,1); return np.where(c<=0.0031308,12.92*c,1.055*np.power(np.maximum(c,1e-12),1/2.4)-0.055)
def dec(s): return np.where(s<=0.04045,s/12.92,((s+0.055)/1.055)**2.4)
def agx(c,power=1.12,sat=1.12):   # as the app's shader
    c=np.maximum(c,1e-10)@IN.T; c=np.clip((np.log2(c)+12.47393)/16.5,0,1); c=sig(c); l=(c@LUM)[...,None]
    c=np.power(np.maximum(c,0),power); c=l+sat*(c-l); c=c@OUT.T; return np.clip(np.power(np.maximum(c,0),2.2),0,1)
def stevens(c,k=1.1,p=0.7):   # NASA's EPIC: byte = (k * reflectance x cos)^0.7
    return dec(np.clip(k*np.maximum(c,0),0,1)**p)
def photo2(c, k=1.5, n=2.4, x0=.008, sat=1.1, p=.7):   # round two: NASA's power between the ends, a dark toe, a long soft shoulder (c: light x exposure, white ground 1.75)
    c = np.maximum(c, 1e-10) @ IN.T; u = (c * k * np.pi / 5.5) ** p; u = u / (1 + u ** n) ** (1 / n) * (c / (c + x0)); l = (u @ LUM)[..., None]
    return dec(np.clip((l + sat * (u - l)) @ OUT.T, 0, 1))
def photo3(c, k=1.7, n=2.4, x0=.008, sat=1.0, p=.7, mix=0.0):   # as photo2, with only a share (mix) of the colour mixing: 0 each colour by itself, 1 as today's curve
    A = np.eye(3) * (1 - mix) + IN * mix; B = np.linalg.inv(A) if mix not in (0, 1) else (np.eye(3) if mix == 0 else OUT)
    c = np.maximum(c, 1e-10) @ A.T; u = (c * k * np.pi / 5.5) ** p; u = u / (1 + u ** n) ** (1 / n) * (c / (c + x0)); l = (u @ LUM)[..., None]
    return dec(np.clip((l + sat * (u - l)) @ B.T, 0, 1))
