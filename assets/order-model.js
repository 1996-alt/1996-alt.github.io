// 所有订单以合格面积为输入，只有毛面积参与运行时间、卷长和实际涂布量计算。
(() => {
  'use strict';
  function rate(value=100){
    const n=Number(value);
    if(!(n>0&&n<=100))throw Error('面积良率应大于 0 且不超过 100%。');
    return n;
  }
  function calculate({area,yieldRate,wet,width,speed,loss,price}){
    const good=Number(area),y=rate(yieldRate),gross=good*100/y;
    if(!(good>0))throw Error('订单合格面积须大于 0。');
    const o={good,gross,yieldRate:y};
    if(width>0)o.length=gross*1000/width;
    if(o.length&&speed>0)o.hours=o.length/speed/60;
    if(wet>0){
      o.net=gross*wet/1000;
      if(loss!=null&&loss!==''){
        if(!(loss>=0&&loss<=100))throw Error('请核对备料加成。');
        o.total=o.net*(1+loss/100);
        if(price!=null&&price!==''){
          if(!(price>=0))throw Error('请核对湿料单价。');
          o.material=o.total*price;
          o.per=o.material/good;
        }
      }
    }
    if(!Object.values(o).every(Number.isFinite))throw Error('订单超出数值范围，请核对单位。');
    return o;
  }
  window.OrderModel={rate,calculate};
})();
