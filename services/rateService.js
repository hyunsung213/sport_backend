const { Rate } = require("../models");

// 점수 변동 공식 (Elo 시스템 변형)
// k는 변동폭으로 상위 랭커는 낮고, 하위 랭커는 높게 설정
const calculateNewRate = (currentRate, opponentRate, result, k = 20) => {
  const expectedScore =
    1 / (1 + Math.pow(10, (opponentRate - currentRate) / 400));
  const newRate = currentRate + k * (result - expectedScore);

  return Math.round(newRate);
};

// Rate 최신화하기
exports.updateUserRate = async (userId, opponentRate, result) => {
  const rate = await Rate.findOne({ where: { userId } });
  if (!rate) throw new Error("Rate 정보가 없습니다.");

  const newRateValue = calculateNewRate(rate.rateValue, opponentRate, result);

  await rate.update({ rateValue: newRateValue });

  return newRateValue;
};
