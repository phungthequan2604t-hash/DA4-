# DA4 – TutorBooking: Nền tảng Đặt lịch Gia sư, Học tập, MetaMask Blockchain & Top Gia sư

Hệ thống EdTech full-stack sử dụng **MongoDB Atlas, Express.js, React.js, Node.js, Socket.IO, Solidity, Hardhat & ethers.js**, tích hợp 3 vai trò độc lập (**Sinh viên**, **Gia sư**, **Quản trị viên**), quy trình xét duyệt gia sư 6 bước, gợi ý theo Tag, chat realtime có bộ lọc từ cấm, thi cuối khóa & học lại giảm 50%, thanh toán song song **VNĐ (VietQR/Chuyển khoản) & MetaMask Crypto**, xác minh chứng chỉ Blockchain, bảng xếp hạng Top Gia sư & tính thu nhập/thưởng/khấu trừ.

---

## 1. Cấu trúc hệ thống chính

- **Backend (`/`):**
  - `server.js`, `node26-fix.js` (tương thích Node.js v26+)
  - `models/`: `accountModel`, `studentModel`, `teacherModel`, `adminModel`, `sessionModel`, `courseModel`, `examModel`, `retakeModel`, `reviewModel`, `messageModel`, `badWordModel`, `chatModerationModel`, `reportModel`, `adminLogModel`, `walletModel`, `exchangeRateModel`, `paymentOrderModel`, `blockchainTransactionModel`, `tutorRankingModel`, `tutorEarningModel`, `fishModel`
  - `controllers/` & `routes/`: `userCtrl`, `studentCtrl`, `teacherCtrl`, `adminCtrl`, `chatCtrl`, `examCtrl`, `blockchainCtrl`, `rankingCtrl`, `adminBlockchainCtrl`, `forumCtrl`, `fishRoute`, `courseRoute`
  - `utils/`: `authMiddleware`, `emailService`, `emailToken`, `matching`, `profanityFilter`, `socket`, `reminderJob`, `upload`, `pricing`, `blockchain`, `fish`, `periods`, `courseSchedule`
- **Smart Contracts (`/contracts` & `hardhat.config.js`):**
  - `DA4TestUSDC.sol` — Token ERC-20 thử nghiệm (`tUSDC`, 6 decimals, có `faucet` thử nghiệm — **không phải tài sản thật**).
  - `DA4TutorPayment.sol` — Hợp đồng thanh toán ghi nhận `orderId` duy nhất, chống thanh toán trùng, kiểm tra số tiền/token, phát sự kiện `OrderPaid` & hỗ trợ hoàn tiền `recordRefund`. Không lưu PII lên Blockchain.
  - `DA4CertificateRegistry.sol` — Lưu mã chứng chỉ và SHA-256 `documentHash` để kiểm tra tính toàn vẹn văn bằng/chứng chỉ.
- **Frontend (`/client`):**
  - Giao diện tiếng Việt chuẩn màu Navy–Blue–White, tích hợp Socket.IO, MetaMask (`ethers.BrowserProvider`), DualPaymentModal (VNĐ + MetaMask), Top Gia sư, Ví Blockchain, Thu nhập & Thưởng Gia sư, và Dashboard Quản trị viên.

---

## 2. Cài đặt & Khởi chạy

### Bước 1: Cấu hình biến môi trường
Sao chép `.env.example` thành `.env` và điền thông tin MongoDB Atlas, JWT, Admin và Blockchain RPC:
```bash
cp .env.example .env
```

### Bước 2: Cài đặt thư viện
```bash
npm install
cd client && npm install --legacy-peer-deps && cd ..
```

### Bước 3: Biên dịch & Triển khai Smart Contract (Localhost Hardhat hoặc Testnet)
- Biên dịch Solidity:
  ```bash
  npm run compile:contracts
  ```
- Chạy node Blockchain cục bộ (cửa sổ terminal riêng):
  ```bash
  npm run node:blockchain
  ```
- Triển khai Smart Contracts lên Localhost (`chainId: 31337`):
  ```bash
  npm run deploy:local
  ```
  Lệnh này tự động lưu địa chỉ `DA4TestUSDC`, `DA4TutorPayment`, `DA4CertificateRegistry` và ABI vào `config/deployedContracts.json`.
- Hoặc triển khai lên Testnet (như Sepolia) sau khi điền `BLOCKCHAIN_RPC_URL`, `BLOCKCHAIN_CHAIN_ID`, `DEPLOYER_PRIVATE_KEY` trong `.env`:
  ```bash
  npm run deploy:testnet
  ```

### Bước 4: Khởi tạo Admin & Đồng bộ Account
```bash
npm run seed:admin
npm run sync:accounts
```

### Bước 5: Chạy Backend & Frontend
- Backend (cổng `5000`): `npm start`
- Frontend (cổng `3000`): `cd client && npm start`

---

## 3. Kiểm thử E2E

Hệ thống đã có kịch bản kiểm thử toàn trình tự động kiểm tra:
- Tài khoản 1 email = 1 `Account`, OTP email, đổi/quên mật khẩu, đăng xuất vô hiệu hóa token cũ, phân quyền RBAC.
- Quy trình Gia sư 6 bước (Email -> Profile/Voice/FB/Certificates -> Admin Duyệt/Từ chối/Yêu cầu bổ sung/Tạm khóa).
- Đặt lịch chống trùng khoảng thời gian, đổi lịch, xác nhận hoàn thành 2 chiều, đánh giá 5 tiêu chí chống trùng.
- Chat 1:1 & Cộng đồng với bộ lọc từ cấm có dấu/không dấu/giãn cách & kiểm duyệt Admin.
- Thi cuối khóa chấm tự động & chính sách Học lại 15 ngày giảm 50%.
- Smart Contract `DA4TestUSDC`, `DA4TutorPayment`, `DA4CertificateRegistry` + liên kết ví MetaMask qua nonce EIP-4361 + thanh toán VNĐ (đối soát Admin) & MetaMask (xác minh RPC Event `OrderPaid`, chống thanh toán trùng).
- Xác minh chứng chỉ SHA-256 + on-chain, tính điểm Top Gia sư (40/25/20/10/5), chốt Top tuần cố định & sinh poster SVG, tính thu nhập/thưởng cấp bậc/khấu trừ xác minh & khiếu nại.
