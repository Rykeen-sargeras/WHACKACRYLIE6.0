export const weapons=[
["foodbag","Food Delivery Bag","assets/weapons/foodbag.png",112,126,8,30,15,.13,.82,18],
["mug","Coffee Mug","assets/weapons/mug.png",76,82,2.6,13,6.5,.42,.62,5],
["keyboard","Keyboard","assets/weapons/keyboard.png",150,58,5,21,10.5,.18,.8,11],
["belt","Belt","assets/weapons/belt.png",154,110,3.5,15,7.5,.12,.88,7],
["extinguisher","Extinguisher","assets/weapons/extinguisher.png",72,145,10,38,19,.12,.8,22],
["chair","Office Chair","assets/weapons/chair.png",155,165,16,48,24,.08,.9,30],
["trophy","Trophy","assets/weapons/trophy.png",104,124,6,27,13.5,.24,.72,15],
["litterbox","Nasty Litterbox","assets/weapons/litterbox.png",148,118,12,40,20,.07,.92,24],
["monitor","Monitor","assets/weapons/monitor.png",140,116,13,44,22,.08,.85,28],
["printer","Printer","assets/weapons/printer.png",146,118,18,52,26,.05,.92,34],
["trashcan","Trash Can","assets/weapons/trashcan.png",118,145,9,33,16.5,.14,.8,19],
["broom","Broom","assets/weapons/broom.png",126,126,3.2,18,9,.18,.74,9]
].map(([id,name,image,w,h,mass,damage,melee,restitution,friction,breakPower])=>({id,name,image,w,h,mass,damage,melee,restitution,friction,breakPower}));