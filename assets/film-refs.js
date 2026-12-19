// 顺序与 CHEM_FILM_TYPES 对应。保留厂家声明的厚度口径，各层不作未经确认的折算。
window.FILM_REFS = [
  {
    grade: '8725 DA（哑光）', source: 'Cosmo Films Korea · 8725 DA 物性表',
    url: 'https://www.cosmofilms.com/public/uploads/pdf/136953923694.pdf#page=1',
    build: '哑光 BOPP 基膜 13 µm（±4%）与 EVA 胶层',
    total: '预涂膜总厚 25 µm（±6.6%）',
    glue: 'EVA 胶层位于卷材内侧', use: '平装书封面、宣传册及纸盒单面覆膜',
    limit: '基膜和成品的公差分列。原表未直接给出胶层厚度，不能把标称厚度差当成实测胶厚。'
  },
  {
    grade: 'Saralam BOPET 热覆膜系列', source: 'Polyplex · Saralam 产品资料',
    url: 'https://www.polyplex.com/saralam',
    build: '双向拉伸 PET 与挤出涂覆树脂',
    total: 'PET 热覆膜系列成品厚度 25–250 µm',
    glue: '系列列举 LDPE、EVA，具体牌号需另核', use: '目录、菜单、地图等印刷品覆膜',
    limit: '厂商仅列系列可供范围，未逐一对应基膜厚度及胶种，不能作为单一规格的公差。'
  },
  {
    grade: 'PCT-2(M) 哑光湿复膜', source: 'Cosmo Films · Wet Lamination Film BOPP Matte',
    url: 'https://www.cosmofilms.com/public/uploads/pdf/1708540508.pdf#page=1',
    build: '共挤 BOPP，一面光亮、一面哑光，双面处理',
    total: '未涂胶基膜均厚 12、13、15、18 或 20 µm（±3%，ASTM D374-C）',
    glue: '复合胶另选，厂商未限定胶种', use: '纸张、纸板及纸盒哑光覆膜',
    limit: '所列厚度仅对应供货膜。额外胶层及被覆材料均未计入，成品总厚需实测。'
  },
  {
    grade: 'LOCTITE ABLESTIK ATB F125E1', source: 'Henkel · ATB F125E1 技术资料',
    url: 'https://datasheets.tdx.henkel.com/LOCTITE-ABLESTIK-ATB-F125E1-en_GL.pdf#page=1',
    build: '环氧胶膜与非 UV 型压敏切割胶带载体',
    total: '胶层 25 µm，载膜 85 µm（分别列示）',
    glue: '热固化环氧胶膜', use: '小尺寸芯片粘接、集成电路及堆叠封装',
    limit: '载膜厚度不计入最终粘接层。该数据用于 DAF 代表产品，未给出通用 B-stage 膜厚。'
  },
  {
    grade: '美信 TPU 热熔胶膜', source: '美信新材料 · 热塑性聚氨酯热熔胶膜产品页',
    url: 'https://www.mxxc.cc/product_view_280_200.html',
    build: '热塑性聚氨酯胶膜，载体结构未列明',
    total: '产品页标称胶膜厚度 50–200 µm',
    glue: '热塑性聚氨酯（TPU）', use: '鞋材面料贴合、商标贴合及泡棉复合',
    limit: '该范围仅对应厂商列出的 TPU 产品，未说明是否含离型层，不能套用至 PO、PA 或 EVA 膜。'
  }
];
