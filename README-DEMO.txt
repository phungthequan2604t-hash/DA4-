DA4 - BO DU LIEU DEMO V1
Giai nen vao thu muc goc DOAN4-GIT. Can ban cap nhat dien dan co models/forumCommentModel.js.
1. node scripts/seedRichDemo.js (xem truoc, khong ghi)
2. node scripts/seedRichDemo.js --apply (tao du lieu trong learning_da4_demo_v1)
3. Sao luu .env ra ngoai repo. Trong MONGO_URI, chi doi ten database sau hostname tu learning thanh learning_da4_demo_v1, giu nguyen cac tham so sau dau ?. Khoi dong lai backend. Khong tat Hardhat.
4. Tai khoan demo: da4-v1-teacher-1@demo.invalid hoac da4-v1-student-1@demo.invalid; mat khau DA4-Demo-2026! (neu khong dat DA4_DEMO_PASSWORD). Chi dung demo rieng, khong public server.
5. Quay ve du lieu cu: khoi phuc .env va khoi dong lai backend. Admin cu khong tu dong co trong DB demo; dung quy trinh khoi tao admin cua du an neu can.
6. --clean chi xoa ID do seeder tao trong database demo. Khong chay sau khi da phat sinh giao dich/du lieu moi lien quan; nen dung database demo moi cho lan test khac. Khong xoa blockchain.
Luu y: trang thai verified chi la mo phong DB rieng, file dinh kem ghi DEMO ONLY; khong co tx hash. 300 luot ghi danh lich su la demo, khong co don hang thanh toan. Khong dung de bao cao doanh thu that. Khong thay doi code ung dung. Chua kiem thu MongoDB live. Neu apply bi loi giua chung, dung --clean truoc khi thu lai (chi khi chua test phat sinh du lieu).
