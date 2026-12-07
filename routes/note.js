const express = require("express");
const router = express.Router();
const noteController = require("../controllers/noteController");

router.post("/", noteController.createNote); // 노트 생성
router.get("/", noteController.getAllNotes); // 전체 노트 조회
router.get("/:id", noteController.getNoteById); // 특정 노트 조회
router.put("/:id", noteController.updateNote); // 노트 수정
router.delete("/:id", noteController.deleteNote); // 노트 삭제

module.exports = router;
