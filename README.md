# Galla Mandi (React + Express + MongoDB Atlas)

## 1. Local setup
1. Node.js LTS (nodejs.org) aur VS Code install karein. ZIP extract karke folder VS Code mein kholein.
2. Terminal > New Terminal, isi folder mein:
   - `npm install`
   - `copy .env.example .env`

## 2. MongoDB Atlas
1. mongodb.com/atlas par account banayein, **Free** cluster create karein.
2. Database Access > Add user: username aur strong password (sirf letters/numbers rakhein), role "Read and write to any database".
3. Network Access > Add IP: local testing ke liye "Current IP".
4. Connect > Drivers se URI copy karein. `.env` mein:
   `MONGODB_URI=mongodb+srv://myuser:MyPass123@cluster0.abcde.mongodb.net/galla_mandi` (example; `galla_mandi` database name hai)
5. Secret banayein: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` aur `JWT_SECRET=` ke aage paste karein.

## 3. Run aur test
`npm run dev`, phir http://localhost:5173. http://localhost:5173/api/health par `connected` aana chahiye.
Sign up karein: **pehla account auto-approve** hota hai. Baad wale accounts Atlas > users collection mein `approved: true` karke approve hote hain.
Naye project copy par `.env` dobara banayein. Signup mein CNIC aur document chahiye; review Atlas ke users collection mein manually hota hai.
Test: edit, filters, lot history, party > purchase > sale > khata aur stock check > page refresh > entry delete.

## 4. GitHub
github.com par account aur khali repository banayein, Git install karein:
```
git init
git add .
git commit -m "Galla Mandi"
git branch -M main
git remote add origin https://github.com/YOUR_NAME/galla-mandi.git
git push -u origin main
```
Baad mein update: `git add .` , `git commit -m "update"` , `git push` (Vercel khud redeploy karega).

## 5. Vercel
1. vercel.com par GitHub se sign in > Add New Project > repository import.
2. Environment Variables mein `MONGODB_URI` aur `JWT_SECRET` add karein (dono private, frontend mein koi variable nahi). Deploy.
3. Vercel Hobby ka IP fixed nahi hota, is liye Atlas Network Access mein `0.0.0.0/0` allow karna parega. Is se koi bhi IP connect karne ki koshish kar sakta hai, to database password bohot strong rakhein.
4. Live link par `/api/health` check karein. Variables badlein to Redeploy karein.

Demo project hai: asli CNIC ya sensitive data na dalein. 5 ghalat passwords par account 15 minute lock hota hai. Vercel Hobby sirf non-commercial use ke liye hai.
