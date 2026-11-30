const router=require('express').Router();
const auth=require('../middlewares/authMiddleware');
const c=require('../controllers/forumCtrl');
router.use(auth);router.get('/',c.list);router.post('/',c.create);router.patch('/:id/review',c.review);module.exports=router;
