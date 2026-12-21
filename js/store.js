const Store=(()=>{
    const CFG={
        apiKey:"AIzaSyAlT6pFrKa--4sRb2ancsO43WnfoGTzCaw",
        authDomain:"stockings-2c136.firebaseapp.com",
        databaseURL:"https://stockings-2c136-default-rtdb.europe-west1.firebasedatabase.app",
        projectId:"stockings-2c136",
        storageBucket:"stockings-2c136.firebasestorage.app",
        messagingSenderId:"835048219323",
        appId:"1:835048219323:web:1ef50787e746de12d07f9e"
    };
    const app=firebase.initializeApp(CFG);
    const auth=firebase.auth(app);
    const db=firebase.database(app);
    const provider=new firebase.auth.GoogleAuthProvider();
    const stamp=firebase.database.ServerValue.TIMESTAMP;

    let _currentUid=null;
    auth.onAuthStateChanged(user=>{ _currentUid=user?user.uid:null; });

    const toArray=snap=>{
        const out=[];
        snap.forEach(c=>out.push({id:c.key,...c.val()}));
        return out;
    };
    const currentUid=()=>auth.currentUser&&auth.currentUser.uid;
    const stockings=roomUid=>db.ref(`stockings/${roomUid}`);
    async function setRoomField(field,value){
        const uid=currentUid();
        if(!uid) return;
        await db.ref(`rooms/${uid}/${field}`).set(value);
    }

    return {
        onAuthChange(fn){
            auth.onAuthStateChanged(async user=>{
                if(!user){
                    fn({user:null,roomUid:null,isOwner:false});
                    return;
                }
                const roomUid=new URLSearchParams(location.search).get('room')||user.uid;
                fn({user,roomUid,isOwner:roomUid===user.uid});
            });
        },

        signIn(){ return auth.signInWithPopup(provider); },
        signOut(){ return auth.signOut(); },

        async ensureRoom(theme='brick'){
            const uid=currentUid();
            if(!uid) return;
            const ref=db.ref(`rooms/${uid}`);
            const snap=await ref.once('value');
            if(!snap.exists()) await ref.set({theme,owner:uid,createdAt:stamp});
        },

        async getRoom(uid){
            const snap=await db.ref(`rooms/${uid}`).once('value');
            return snap.val();
        },

        setRoomTheme(theme){ return setRoomField('theme',theme); },
        setRoomOwnerName(name){ return setRoomField('ownerName',name); },

        async list(roomUid){
            const snap=await stockings(roomUid).orderByChild('createdAt').once('value');
            return toArray(snap);
        },

        async add(roomUid,{name,text,variant}){
            const user=auth.currentUser;
            if(!user) throw new Error('Not signed in');
            const ref=stockings(roomUid).push();
            const record={name:name||'',text,variant,createdAt:stamp,owner:user.uid};
            await ref.set(record);
            return {id:ref.key,...record,createdAt:Date.now()};
        },

        async remove(roomUid,id){
            await stockings(roomUid).child(id).remove();
        },

        subscribe(roomUid,fn){
            const ref=stockings(roomUid).orderByChild('createdAt');
            ref.on('value',snap=>fn(toArray(snap)));
            return ()=>ref.off('value');
        },

        get currentUid(){ return _currentUid; },

        shareUrl(uid){
            return `${location.origin}${location.pathname}?room=${uid}`;
        }
    };
})();