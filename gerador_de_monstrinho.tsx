import React, { useState, useEffect, useRef } from 'react';
import { 
  Sparkles, 
  Printer, 
  Volume2, 
  RotateCcw, 
  FlaskConical, 
  Users, 
  HelpCircle as QuestionIcon,
  VolumeX,
  UserPlus,
  Delete,
  Eye,
  X,
  Download,
  FileText,
  CheckCircle2
} from 'lucide-react';

// Algoritmo local robusto para prevenir quebras com palavras acentuadas (como "CABEÇA", "MÃOS", etc.)
const QRCodeLocal = (() => {
  const QRMode = { MODE_NUMBER: 1 << 0, MODE_ALPHA_NUM: 1 << 1, MODE_8BIT_BYTE: 1 << 2, MODE_KANJI: 1 << 3 };
  const QRErrorCorrectLevel = { L: 1, M: 0, Q: 3, H: 2 };
  const QRMaskPattern = { PATTERN000: 0, PATTERN001: 1, PATTERN010: 2, PATTERN011: 3, PATTERN100: 4, PATTERN101: 5, PATTERN110: 6, PATTERN111: 7 };
  const QRUtil = {
    PATTERN_POSITION_TABLE: [
      [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50], [6, 30, 54], [6, 32, 58], [6, 34, 62],
      [6, 26, 46, 66], [6, 26, 48, 70], [6, 26, 50, 74], [6, 30, 54, 78], [6, 30, 56, 82], [6, 30, 58, 86], [6, 34, 62, 90], [6, 28, 50, 72, 94],
      [6, 26, 50, 74, 98], [6, 30, 54, 78, 102], [6, 30, 56, 82, 106], [6, 30, 58, 86, 110], [6, 34, 62, 90, 114], [6, 26, 50, 74, 98, 122],
      [6, 30, 54, 78, 102, 126], [6, 26, 52, 78, 104, 130], [6, 30, 56, 82, 108, 134], [6, 30, 58, 86, 112, 138], [6, 30, 58, 86, 114, 142],
      [6, 34, 62, 90, 118, 146], [6, 30, 54, 78, 102, 126, 150], [6, 24, 50, 76, 102, 128, 154], [6, 28, 54, 80, 106, 132, 158], [6, 32, 58, 84, 110, 136, 162],
      [6, 26, 54, 82, 110, 138, 166], [6, 30, 58, 86, 114, 142, 170]
    ],
    G15: (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | (1 << 0),
    G18: (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | (1 << 0),
    G15_MASK: (1 << 14) | (1 << 12) | (1 << 10) | (1 << 4) | (1 << 1),
    getBCHTypeInfo: function(data) {
      let r = data << 10;
      while (QRUtil.getBCHDigit(r) - QRUtil.getBCHDigit(QRUtil.G15) >= 0) {
        r ^= (QRUtil.G15 << (QRUtil.getBCHDigit(r) - QRUtil.getBCHDigit(QRUtil.G15)));
      }
      return ((data << 10) | r) ^ QRUtil.G15_MASK;
    },
    getBCHTypeNumber: function(data) {
      let r = data << 12;
      while (QRUtil.getBCHDigit(r) - QRUtil.getBCHDigit(QRUtil.G18) >= 0) {
        r ^= (QRUtil.G18 << (QRUtil.getBCHDigit(r) - QRUtil.getBCHDigit(QRUtil.G18)));
      }
      return (data << 12) | r;
    },
    getBCHDigit: function(data) {
      let digit = 0;
      while (data !== 0) { digit++; data >>>= 1; }
      return digit;
    },
    getPatternPosition: function(typeNumber) { return QRUtil.PATTERN_POSITION_TABLE[typeNumber - 1]; },
    getMask: function(maskPattern, i, j) {
      switch (maskPattern) {
        case QRMaskPattern.PATTERN000: return (i + j) % 2 === 0;
        case QRMaskPattern.PATTERN001: return i % 2 === 0;
        case QRMaskPattern.PATTERN010: return j % 3 === 0;
        case QRMaskPattern.PATTERN011: return (i + j) % 3 === 0;
        case QRMaskPattern.PATTERN100: return (Math.floor(i / 2) + Math.floor(j / 3)) % 2 === 0;
        case QRMaskPattern.PATTERN101: return (i * j) % 2 + (i * j) % 3 === 0;
        case QRMaskPattern.PATTERN110: return ((i * j) % 2 + (i * j) % 3) % 2 === 0;
        case QRMaskPattern.PATTERN111: return ((i + j) % 2 + (i * j) % 3) % 2 === 0;
        default: throw new Error("MASCARA INVALIDA: " + maskPattern);
      }
    },
    getErrorCorrectPolynomial: function(errorCorrectLength) {
      let a = new QRPolynomial([1], 0);
      for (let i = 0; i < errorCorrectLength; i++) {
        a = a.multiply(new QRPolynomial([1, QRMath.gexp(i)], 0));
      }
      return a;
    },
    getLengthInBits: function(mode, type) {
      if (1 <= type && type < 10) {
        switch (mode) {
          case QRMode.MODE_NUMBER: return 10;
          case QRMode.MODE_ALPHA_NUM: return 9;
          case QRMode.MODE_8BIT_BYTE: return 8;
          case QRMode.MODE_KANJI: return 8;
          default: throw new Error("MODO INVALIDO: " + mode);
        }
      } else if (type < 27) {
        switch (mode) {
          case QRMode.MODE_NUMBER: return 12;
          case QRMode.MODE_ALPHA_NUM: return 11;
          case QRMode.MODE_8BIT_BYTE: return 16;
          case QRMode.MODE_KANJI: return 10;
          default: throw new Error("MODO INVALIDO: " + mode);
        }
      } else if (type < 41) {
        switch (mode) {
          case QRMode.MODE_NUMBER: return 14;
          case QRMode.MODE_ALPHA_NUM: return 13;
          case QRMode.MODE_8BIT_BYTE: return 16;
          case QRMode.MODE_KANJI: return 12;
          default: throw new Error("MODO INVALIDO: " + mode);
        }
      } else {
        throw new Error("VERSAO INVALIDA: " + type);
      }
    },
    getLostPoint: function(qrCode) {
      let moduleCount = qrCode.getModuleCount();
      let lostPoint = 0;
      for (let row = 0; row < moduleCount; row++) {
        for (let col = 0; col < moduleCount; col++) {
          let sameColorCount = 0;
          let dark = qrCode.isDark(row, col);
          for (let r = -1; r <= 1; r++) {
            if (row + r < 0 || moduleCount <= row + r) continue;
            for (let c = -1; c <= 1; c++) {
              if (col + c < 0 || moduleCount <= col + c) continue;
              if (r === 0 && c === 0) continue;
              if (dark === qrCode.isDark(row + r, col + c)) sameColorCount++;
            }
          }
          if (sameColorCount > 5) lostPoint += (3 + sameColorCount - 5);
        }
      }
      for (let row = 0; row < moduleCount - 1; row++) {
        for (let col = 0; col < moduleCount - 1; col++) {
          let count = 0;
          if (qrCode.isDark(row, col)) count++;
          if (qrCode.isDark(row + 1, col)) count++;
          if (qrCode.isDark(row, col + 1)) count++;
          if (qrCode.isDark(row + 1, col + 1)) count++;
          if (count === 0 || count === 4) lostPoint += 3;
        }
      }
      for (let row = 0; row < moduleCount; row++) {
        for (let col = 0; col < moduleCount - 6; col++) {
          if (qrCode.isDark(row, col) && !qrCode.isDark(row, col + 1) && qrCode.isDark(row, col + 2) && qrCode.isDark(row, col + 3) && qrCode.isDark(row, col + 4) && !qrCode.isDark(row, col + 5) && qrCode.isDark(row, col + 6)) {
            lostPoint += 40;
          }
        }
      }
      for (let col = 0; col < moduleCount; col++) {
        for (let row = 0; row < moduleCount - 6; row++) {
          if (qrCode.isDark(row, col) && !qrCode.isDark(row + 1, col) && qrCode.isDark(row + 2, col) && qrCode.isDark(row + 3, col) && qrCode.isDark(row + 4, col) && !qrCode.isDark(row + 5, col) && qrCode.isDark(row + 6, col)) {
            lostPoint += 40;
          }
        }
      }
      let darkCount = 0;
      for (let col = 0; col < moduleCount; col++) {
        for (let row = 0; row < moduleCount; row++) {
          if (qrCode.isDark(row, col)) darkCount++;
        }
      }
      let ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
      lostPoint += ratio * 10;
      return lostPoint;
    }
  };

  const QRMath = {
    glog: function(n) { if (n < 1) { throw new Error("GLOG ERROR"); } return QRMath.LOG_TABLE[n]; },
    gexp: function(n) { while (n < 0) { n += 255; } while (n >= 256) { n -= 255; } return QRMath.EXP_TABLE[n]; },
    EXP_TABLE: new Array(256),
    LOG_TABLE: new Array(256)
  };
  for (let i = 0; i < 8; i++) { QRMath.EXP_TABLE[i] = 1 << i; }
  for (let i = 8; i < 256; i++) { QRMath.EXP_TABLE[i] = QRMath.EXP_TABLE[i - 4] ^ QRMath.EXP_TABLE[i - 5] ^ QRMath.EXP_TABLE[i - 6] ^ QRMath.EXP_TABLE[i - 8]; }
  for (let i = 0; i < 255; i++) { QRMath.LOG_TABLE[QRMath.EXP_TABLE[i]] = i; }

  function QRPolynomial(num, shift) {
    if (num.length === undefined) { throw new Error(num.length + "/" + shift); }
    let offset = 0;
    while (offset < num.length && num[offset] === 0) { offset++; }
    this.num = new Array(num.length - offset + shift);
    for (let i = 0; i < num.length - offset; i++) { this.num[i] = num[i + offset]; }
    for (let i = num.length - offset; i < this.num.length; i++) { this.num[i] = 0; }
  }
  QRPolynomial.prototype = {
    get: function(index) { return this.num[index]; },
    getLength: function() { return this.num.length; },
    multiply: function(e) {
      let num = new Array(this.getLength() + e.getLength() - 1);
      for (let i = 0; i < this.getLength(); i++) {
        for (let j = 0; j < e.getLength(); j++) {
          num[i + j] ^= QRMath.gexp(QRMath.glog(this.get(i)) + QRMath.glog(e.get(j)));
        }
      }
      return new QRPolynomial(num, 0);
    },
    mod: function(e) {
      if (this.getLength() - e.getLength() < 0) { return this; }
      let ratio = QRMath.glog(this.get(0)) - QRMath.glog(e.get(0));
      let num = new Array(this.getLength());
      for (let i = 0; i < this.getLength(); i++) { num[i] = this.get(i); }
      for (let i = 0; i < e.getLength(); i++) { num[i] ^= QRMath.gexp(QRMath.glog(e.get(i)) + ratio); }
      return new QRPolynomial(num, 0).mod(e);
    }
  };

  function QRRSBlock(totalCount, dataCount) {
    this.totalCount = totalCount;
    this.dataCount = dataCount;
  }
  
  QRRSBlock.RS_BLOCK_TABLE = [
    [1, 26, 19], [1, 26, 16], [1, 26, 13], [1, 26, 9],
    [1, 44, 34], [1, 44, 28], [1, 44, 22], [1, 44, 16],
    [1, 70, 55], [1, 70, 44], [2, 35, 17], [2, 35, 13],
    [1, 100, 80], [2, 50, 32], [2, 50, 24], [4, 25, 9],
    [1, 134, 108], [2, 67, 43], [2, 33, 15, 2, 34, 16], [2, 33, 11, 2, 34, 12],
    [2, 86, 68], [4, 43, 27], [4, 43, 19], [4, 43, 15],
    [2, 98, 78], [4, 49, 31], [2, 32, 14, 4, 33, 15], [4, 39, 13, 1, 40, 14],
    [2, 121, 97], [2, 60, 38, 2, 61, 39], [4, 40, 18, 2, 41, 19], [4, 40, 14, 2, 41, 15],
    [2, 146, 116], [3, 58, 36, 2, 59, 37], [4, 36, 16, 4, 37, 17], [4, 36, 12, 4, 37, 13],
    [2, 86, 68, 2, 87, 69], [4, 69, 43, 1, 70, 44], [6, 43, 19, 2, 44, 20], [6, 43, 15, 2, 44, 16],
    [4, 101, 81], [1, 80, 50, 4, 81, 51], [4, 50, 22, 4, 51, 23], [3, 36, 12, 8, 37, 13],
    [2, 116, 92, 2, 117, 93], [6, 58, 36, 2, 59, 37], [4, 46, 20, 6, 47, 21], [7, 42, 14, 4, 43, 15],
    [4, 133, 107], [8, 59, 37, 1, 60, 38], [8, 44, 20, 4, 45, 21], [12, 33, 11, 4, 34, 12],
    [3, 145, 115, 1, 146, 116], [4, 64, 40, 5, 65, 41], [11, 36, 16, 5, 37, 17], [11, 36, 12, 5, 37, 13]
  ];

  QRRSBlock.getRSBlocks = function(typeNumber, errorCorrectLevel) {
    let rsBlock = QRRSBlock.getRsBlockTable(typeNumber, errorCorrectLevel);
    if (rsBlock === undefined) { throw new Error("ERRO DE EXECUÇÃO DE BLOCOS RS"); }
    let length = rsBlock.length / 3;
    let list = [];
    for (let i = 0; i < length; i++) {
      let count = rsBlock[i * 3 + 0];
      let totalCount = rsBlock[i * 3 + 1];
      let dataCount = rsBlock[i * 3 + 2];
      for (let j = 0; j < count; j++) { list.push(new QRRSBlock(totalCount, dataCount)); }
    }
    return list;
  };

  QRRSBlock.getRsBlockTable = function(typeNumber, errorCorrectLevel) {
    switch (errorCorrectLevel) {
      case QRErrorCorrectLevel.L: return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
      case QRErrorCorrectLevel.M: return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
      case QRErrorCorrectLevel.Q: return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
      case QRErrorCorrectLevel.H: return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
      default: return undefined;
    }
  };

  function QRBitBuffer() { this.buffer = []; this.length = 0; }
  QRBitBuffer.prototype = {
    get: function(index) { let bufIndex = Math.floor(index / 8); return ((this.buffer[bufIndex] >>> (7 - index % 8)) & 1) === 1; },
    put: function(num, length) { for (let i = 0; i < length; i++) { this.putBit(((num >>> (length - i - 1)) & 1) === 1); } },
    getLengthInBits: function() { return this.length; },
    putBit: function(bit) {
      let bufIndex = Math.floor(this.length / 8);
      if (this.buffer.length <= bufIndex) { this.buffer.push(0); }
      if (bit) { this.buffer[bufIndex] |= (0x80 >>> (this.length % 8)); }
      this.length++;
    }
  };

  function QR8bitByte(data) { this.mode = QRMode.MODE_8BIT_BYTE; this.data = data; }
  QR8bitByte.prototype = {
    getLength: function() { return this.data.length; },
    write: function(buffer) { for (let i = 0; i < this.data.length; i++) { buffer.put(this.data.charCodeAt(i), 8); } }
  };

  function QRCodeModel(typeNumber, errorCorrectLevel) {
    this.typeNumber = typeNumber;
    this.errorCorrectLevel = errorCorrectLevel;
    this.modules = null;
    this.moduleCount = 0;
    this.dataCache = null;
    this.dataList = [];
  }
  QRCodeModel.prototype = {
    addData: function(data) { let newData = new QR8bitByte(data); this.dataList.push(newData); this.dataCache = null; },
    isDark: function(row, col) { if (row < 0 || this.moduleCount <= row || col < 0 || this.moduleCount <= col) { throw new Error(row + "," + col); } return this.modules[row][col]; },
    getModuleCount: function() { return this.moduleCount; },
    make: function() { this.makeImpl(false, this.getBestMaskPattern()); },
    makeImpl: function(test, maskPattern) {
      this.moduleCount = this.typeNumber * 4 + 17;
      this.modules = new Array(this.moduleCount);
      for (let row = 0; row < this.moduleCount; row++) {
        this.modules[row] = new Array(this.moduleCount);
        for (let col = 0; col < this.moduleCount; col++) { this.modules[row][col] = null; }
      }
      this.setupPositionProbePattern(0, 0);
      this.setupPositionProbePattern(this.moduleCount - 7, 0);
      this.setupPositionProbePattern(0, this.moduleCount - 7);
      this.setupPositionAdjustPattern();
      this.setupTimingPattern();
      this.setupTypeInfo(test, maskPattern);
      if (this.typeNumber >= 7) { this.setupTypeNumber(test); }
      if (this.dataCache === null) { this.dataCache = QRCodeModel.createData(this.typeNumber, this.errorCorrectLevel, this.dataList); }
      this.mapData(this.dataCache, maskPattern);
    },
    setupPositionProbePattern: function(row, col) {
      for (let r = -1; r <= 7; r++) {
        if (row + r <= -1 || this.moduleCount <= row + r) continue;
        for (let c = -1; c <= 7; c++) {
          if (col + c <= -1 || this.moduleCount <= col + c) continue;
          if ((0 <= r && r <= 6 && (c === 0 || c === 6)) || (0 <= c && c <= 6 && (r === 0 || r === 6)) || (2 <= r && r <= 4 && 2 <= c && c <= 4)) {
            this.modules[row + r][col + c] = true;
          } else {
            this.modules[row + r][col + c] = false;
          }
        }
      }
    },
    getBestMaskPattern: function() {
      let minLostPoint = 0;
      let pattern = 0;
      for (let i = 0; i < 8; i++) {
        this.makeImpl(true, i);
        let lostPoint = QRUtil.getLostPoint(this);
        if (i === 0 || minLostPoint > lostPoint) { minLostPoint = lostPoint; pattern = i; }
      }
      return pattern;
    },
    setupTimingPattern: function() {
      for (let r = 8; r < this.moduleCount - 8; r++) { if (this.modules[r][6] !== null) continue; this.modules[r][6] = (r % 2 === 0); }
      for (let c = 8; c < this.moduleCount - 8; c++) { if (this.modules[6][c] !== null) continue; this.modules[6][c] = (c % 2 === 0); }
    },
    setupPositionAdjustPattern: function() {
      let pos = QRUtil.getPatternPosition(this.typeNumber);
      for (let i = 0; i < pos.length; i++) {
        for (let j = 0; j < pos.length; j++) {
          let row = pos[i];
          let col = pos[j];
          if (this.modules[row][col] !== null) continue;
          for (let r = -2; r <= 2; r++) {
            for (let c = -2; c <= 2; c++) {
              if (r === -2 || r === 2 || c === -2 || c === 2 || (r === 0 && c === 0)) {
                this.modules[row + r][col + c] = true;
              } else {
                this.modules[row + r][col + c] = false;
              }
            }
          }
        }
      }
    },
    setupTypeNumber: function(test) {
      let bits = QRUtil.getBCHTypeNumber(this.typeNumber);
      for (let i = 0; i < 18; i++) {
        let mod = (!test && ((bits >> i) & 1) === 1);
        this.modules[Math.floor(i / 3)][i % 3 + this.moduleCount - 8 - 3] = mod;
      }
      for (let i = 0; i < 18; i++) {
        let mod = (!test && ((bits >> i) & 1) === 1);
        this.modules[i % 3 + this.moduleCount - 8 - 3][Math.floor(i / 3)] = mod;
      }
    },
    setupTypeInfo: function(test, maskPattern) {
      let data = (this.errorCorrectLevel << 3) | maskPattern;
      let bits = QRUtil.getBCHTypeInfo(data);
      for (let i = 0; i < 15; i++) {
        let mod = (!test && ((bits >> i) & 1) === 1);
        if (i < 6) { this.modules[i][8] = mod; } else if (i < 8) { this.modules[i + 1][8] = mod; } else { this.modules[this.moduleCount - 15 + i][8] = mod; }
      }
      for (let i = 0; i < 15; i++) {
        let mod = (!test && ((bits >> i) & 1) === 1);
        if (i < 8) { this.modules[8][this.moduleCount - i - 1] = mod; } else if (i < 9) { this.modules[8][15 - i - 1 + 1] = mod; } else { this.modules[8][15 - i - 1] = mod; }
      }
      this.modules[this.moduleCount - 8][8] = !test;
    },
    mapData: function(data, maskPattern) {
      let inc = -1;
      let row = this.moduleCount - 1;
      let bitIndex = 0;
      let byteIndex = 0;
      for (let col = this.moduleCount - 1; col > 0; col -= 2) {
        if (col === 6) col--;
        while (true) {
          for (let c = 0; c < 2; c++) {
            let colIndex = col - c;
            if (this.modules[row][colIndex] === null) {
              let dark = false;
              if (byteIndex < data.length) { dark = (((data[byteIndex] >>> (7 - bitIndex)) & 1) === 1); }
              let mask = QRUtil.getMask(maskPattern, row, colIndex);
              if (mask) { dark = !dark; }
              this.modules[row][colIndex] = dark;
              bitIndex++;
              if (bitIndex === 8) { byteIndex++; bitIndex = 0; }
            }
          }
          row += inc;
          if (row < 0 || this.moduleCount <= row) { row -= inc; inc = -inc; break; }
        }
      }
    }
  };
  QRCodeModel.createData = function(typeNumber, errorCorrectLevel, dataList) {
    let rsBlocks = QRRSBlock.getRSBlocks(typeNumber, errorCorrectLevel);
    let buffer = new QRBitBuffer();
    for (let i = 0; i < dataList.length; i++) {
      let data = dataList[i];
      buffer.put(data.mode, 4);
      buffer.put(data.getLength(), QRUtil.getLengthInBits(data.mode, typeNumber));
      data.write(buffer);
    }
    let totalDataCount = 0;
    for (let i = 0; i < rsBlocks.length; i++) { totalDataCount += rsBlocks[i].dataCount; }
    if (buffer.getLengthInBits() > totalDataCount * 8) {
      throw new Error("LIMITE DE DADOS EXCEDIDO: " + buffer.getLengthInBits() + " > " + (totalDataCount * 8));
    }
    if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) { buffer.put(0, 4); }
    while (buffer.getLengthInBits() % 8 !== 0) { buffer.putBit(false); }
    while (true) {
      if (buffer.getLengthInBits() >= totalDataCount * 8) { break; }
      buffer.put(QRCodeModel.PAD0, 8);
      if (buffer.getLengthInBits() >= totalDataCount * 8) { break; }
      buffer.put(QRCodeModel.PAD1, 8);
    }
    return QRCodeModel.createBytes(buffer, rsBlocks);
  };
  QRCodeModel.PAD0 = 0xEC;
  QRCodeModel.PAD1 = 0x11;
  QRCodeModel.createBytes = function(buffer, rsBlocks) {
    let offset = 0;
    let maxDcCount = 0;
    let maxEcCount = 0;
    let dcdata = new Array(rsBlocks.length);
    let ecdata = new Array(rsBlocks.length);
    for (let r = 0; r < rsBlocks.length; r++) {
      let dcCount = rsBlocks[r].dataCount;
      let ecCount = rsBlocks[r].totalCount - dcCount;
      maxDcCount = Math.max(maxDcCount, dcCount);
      maxEcCount = Math.max(maxEcCount, ecCount);
      dcdata[r] = new Array(dcCount);
      for (let i = 0; i < dcdata[r].length; i++) { dcdata[r][i] = 0xff & buffer.buffer[i + offset]; }
      offset += dcCount;
      let rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
      let rawPoly = new QRPolynomial(dcdata[r], rsPoly.getLength() - 1);
      let modPoly = rawPoly.mod(rsPoly);
      ecdata[r] = new Array(rsPoly.getLength() - 1);
      for (let i = 0; i < ecdata[r].length; i++) {
        let modIndex = i + modPoly.getLength() - ecdata[r].length;
        ecdata[r][i] = (modIndex >= 0) ? modPoly.get(modIndex) : 0;
      }
    }
    let totalCodeCount = 0;
    for (let i = 0; i < rsBlocks.length; i++) { totalCodeCount += rsBlocks[i].totalCount; }
    let data = new Array(totalCodeCount);
    let index = 0;
    for (let i = 0; i < maxDcCount; i++) {
      for (let r = 0; r < rsBlocks.length; r++) { if (i < dcdata[r].length) { data[index++] = dcdata[r][i]; } }
    }
    for (let i = 0; i < maxEcCount; i++) {
      for (let r = 0; r < rsBlocks.length; r++) { if (i < ecdata[r].length) { data[index++] = ecdata[r][i]; } }
    }
    return data;
  };

  function utf8Encode(string) {
    string = string.replace(/\r\n/g, "\n");
    let utftext = "";
    for (let n = 0; n < string.length; n++) {
      let c = string.charCodeAt(n);
      if (c < 128) {
        utftext += String.fromCharCode(c);
      } else if ((c > 127) && (c < 2048)) {
        utftext += String.fromCharCode((c >> 6) | 192);
        utftext += String.fromCharCode((c & 63) | 128);
      } else {
        utftext += String.fromCharCode((c >> 12) | 224);
        utftext += String.fromCharCode(((c >> 6) & 63) | 128);
        utftext += String.fromCharCode((c & 63) | 128);
      }
    }
    return utftext;
  }

  return {
    gerarDataUrl: function(texto, tamanho = 180) {
      try {
        const textoProcessado = utf8Encode(texto);
        let qr = new QRCodeModel(14, QRErrorCorrectLevel.L);
        qr.addData(textoProcessado);
        qr.make();
        let moduleCount = qr.getModuleCount();
        let canvas = document.createElement('canvas');
        canvas.width = tamanho;
        canvas.height = tamanho;
        let ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, tamanho, tamanho);
        let tamanhoModulo = Math.floor((tamanho - 10) / moduleCount);
        let margem = Math.floor((tamanho - (tamanhoModulo * moduleCount)) / 2);
        ctx.fillStyle = '#000000';
        for (let row = 0; row < moduleCount; row++) {
          for (let col = 0; col < moduleCount; col++) {
            if (qr.isDark(row, col)) {
              ctx.fillRect(margem + col * tamanhoModulo, margem + row * tamanhoModulo, tamanhoModulo, tamanhoModulo);
            }
          }
        }
        return canvas.toDataURL('image/png');
      } catch (e) {
        console.error("ERRO CRÍTICO AO GERAR QR CODE:", e);
        return '';
      }
    }
  };
})();

const apiKey = ""; 

const SUGESTOES = [
  "PELUDO", "GELATINA", "BRILHANTE", "METAL", "ALGODÃO DOCE", 
  "ESCAMOSO", "CROCHÊ", "CHOCOLATE", "GLITTER", "COLORIDO", 
  "NEON", "FOGO", "PEDRA", "GIGANTE", "PEQUENO"
];

export default function App() {
  const [tela, setTela] = useState('inicial'); 
  const [narrando, setNarrando] = useState(false);
  const [audioUrl, setAudioUrl] = useState(null);
  const [audioTocando, setAudioTocando] = useState(false);
  const audioRef = useRef(null);

  // Informações do Grupo
  const [alunos, setAlunos] = useState(['', '', '', '']);
  const [sala, setSala] = useState('');

  // Características do Monstrinho
  const [caracteristicas, setCaracteristicas] = useState({
    cabeca: '',
    cabelo: '',
    olhos: '',
    orelhas: '',
    chifre: '', 
    braços: '',
    maos: '',
    garras: '',
    pernas: '',
    barriga: '',
    asas: '', 
    cauda: '' 
  });

  const [campoAtivo, setCampoAtivo] = useState('cabeca');
  const [monstrinhoImg, setMonstrinhoImg] = useState(null);
  const [gerandoImg, setGerandoImg] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  
  // Estado para a Ficha Compilada de Impressão (A4)
  const [fichaCompiladaUrl, setFichaCompiladaUrl] = useState(null);
  const [fichaCompiladaJpgUrl, setFichaCompiladaJpgUrl] = useState(null);
  const [mostrarCentralImpressao, setMostrarCentralImpressao] = useState(false);
  const [gerandoFicha, setGerandoFicha] = useState(false);

  // Estados do QR Code Local
  const [qrCodeUrl, setQrCodeUrl] = useState('');

  const TEXTO_INTRODUCAO = "BEM-VINDO AO LABORATÓRIO DO DOUTOR EDMUNDO WENDAL, AQUI OS EXPERIMENTOS MAIS BIZARROS E FOFINHOS SÃO REALIZADOS! AJUDE-ME A CRIAR UMA NOVA CRIATURA HOJE!";

  useEffect(() => {
    gerarNarracao(TEXTO_INTRODUCAO);

    // Carregar biblioteca jsPDF de forma assíncrona com fallback automático
    const carregarJsPDF = () => {
      if (window.jspdf) return;
      const script = document.createElement('script');
      script.src = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
      script.async = true;
      script.onload = () => console.log("JSPDF CARREGADO COM SUCESSO!");
      script.onerror = () => {
        // Fallback em caso de falha de conexão na rede escolar
        const fallbackScript = document.createElement('script');
        fallbackScript.src = "https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js";
        fallbackScript.async = true;
        document.head.appendChild(fallbackScript);
      };
      document.head.appendChild(script);
    };
    
    carregarJsPDF();
  }, []);

  useEffect(() => {
    if (tela === 'resultado') {
      const textoFicha = obterTextoFicha();
      const qrDataUrl = QRCodeLocal.gerarDataUrl(textoFicha, 180);
      setQrCodeUrl(qrDataUrl);
    }
  }, [caracteristicas, alunos, sala, tela]);

  const pcmToWav = (pcmBase64, sampleRate = 24000) => {
    try {
      const binaryString = window.atob(pcmBase64);
      const len = binaryString.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      const buffer = bytes.buffer;
      const wavHeader = new ArrayBuffer(44);
      const view = new DataView(wavHeader);
      
      const writeString = (v, offset, string) => {
        for (let i = 0; i < string.length; i++) {
          v.setUint8(offset + i, string.charCodeAt(i));
        }
      };

      writeString(view, 0, 'RIFF');
      view.setUint32(4, 36 + buffer.byteLength, true);
      writeString(view, 8, 'WAVE');
      writeString(view, 12, 'fmt ');
      view.setUint32(16, 16, true);
      view.setUint16(20, 1, true); 
      view.setUint16(22, 1, true); 
      view.setUint32(24, sampleRate, true);
      view.setUint32(28, sampleRate * 2, true);
      view.setUint16(32, 2, true);
      view.setUint16(34, 16, true);
      writeString(view, 36, 'data');
      view.setUint32(40, buffer.byteLength, true);

      const blob = new Blob([wavHeader, buffer], { type: 'audio/wav' });
      return URL.createObjectURL(blob);
    } catch (e) {
      console.error("ERRO AO PROCESSAR AUDIO:", e);
      return null;
    }
  };

  const gerarNarracao = async (texto, retryCount = 0) => {
    setNarrando(true);
    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${apiKey}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `Diga com voz alegre, caricata e entusiasmada de cientista maluco: ${texto}` }] }],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: "Fenrir" }
              }
            }
          },
          model: "gemini-2.5-flash-preview-tts"
        })
      });

      if (!response.ok) throw new Error("Erro na requisição de áudio");
      const result = await response.json();
      const base64Audio = result.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (base64Audio) {
        const url = pcmToWav(base64Audio);
        if (url) {
          setAudioUrl(url);
          setTimeout(() => {
            if (audioRef.current) {
              audioRef.current.src = url;
              audioRef.current.play()
                .then(() => setAudioTocando(true))
                .catch(e => console.log("PLAY INHIBITED:", e));
            }
          }, 200);
        }
      }
    } catch (error) {
      if (retryCount < 2) {
        setTimeout(() => gerarNarracao(texto, retryCount + 1), 2000);
      }
    } finally {
      setNarrando(false);
    }
  };

  const alternarAudio = () => {
    if (!audioRef.current) return;
    if (audioTocando) {
      audioRef.current.pause();
      setAudioTocando(false);
    } else {
      audioRef.current.play()
        .then(() => setAudioTocando(true))
        .catch(() => {});
    }
  };

  const lidarComBotaoTeclado = (valor) => {
    setCaracteristicas(prev => {
      const atual = prev[campoAtivo] || '';
      let novoValor = atual;

      if (valor === 'APAGAR') {
        novoValor = atual.slice(0, -1);
      } else if (valor === 'LIMPAR') {
        novoValor = '';
      } else if (valor === 'ESPAÇO') {
        novoValor = atual + ' ';
      } else {
        novoValor = atual + valor;
      }

      return {
        ...prev,
        [campoAtivo]: novoValor.toUpperCase()
      };
    });
  };

  const aplicarSugestao = (sugestao) => {
    setCaracteristicas(prev => {
      const atual = prev[campoAtivo] || '';
      const novoValor = atual ? `${atual} ${sugestao}` : sugestao;
      return {
        ...prev,
        [campoAtivo]: novoValor.toUpperCase()
      };
    });
  };

  const criarMonstrinho = async (retryCount = 0) => {
    setTela('gerando');
    setGerandoImg(true);
    setStatusMsg('');

    let promptTexto = "";
    
    try {
      const systemPrompt = `You are an expert prompt engineer for Imagen 4.0 specialized in creating cute, friendly, colorful 3D Pixar/claymation style cartoon monsters based on children's imaginative designs.
      Translate the given Portuguese description features into a single, cohesive, ultra-detailed English image prompt.
      Always enforce the following style parameters: very friendly, colorful, kid-friendly design, 3D render, Pixar look, claymation aesthetic, centered full-body view, clean solid neutral studio background, and soft ambient lighting.
      Translate and enrich the children's inputs so the visual details match exactly (e.g. if head is "PELUDA E AZUL", write "fluffy blue fur head", if body is "GELATINA VERDE", write "translucent shiny green slime belly").
      Return ONLY the final prompt in plain English text. Do not include markdown, explanations, warnings, or intro text.`;

      const userPrompt = `Translate and enrich this custom kid monster design:
      - Head (Cabeça): ${caracteristicas.cabeca || 'soft and friendly'}
      - Hair (Cabelo): ${caracteristicas.cabelo || 'none'}
      - Eyes (Olhos): ${caracteristicas.olhos || 'big and happy'}
      - Ears (Orelhas): ${caracteristicas.orelhas || 'none'}
      - Horn (Chifre): ${caracteristicas.chifre || 'none'}
      - Arms (Braços): ${caracteristicas.braços || 'chubby'}
      - Hands (Mãos): ${caracteristicas.maos || 'little'}
      - Claws (Garras): ${caracteristicas.garras || 'none'}
      - Legs (Pernas): ${caracteristicas.pernas || 'short'}
      - Belly (Barriga): ${caracteristicas.barriga || 'soft'}
      - Wings (Asas): ${caracteristicas.asas || 'none'}
      - Tail (Cauda): ${caracteristicas.cauda || 'none'}`;

      const geminiResponse = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: userPrompt }] }],
          systemInstruction: { parts: [{ text: systemPrompt }] }
        })
      });

      if (geminiResponse.ok) {
        const geminiResult = await geminiResponse.json();
        promptTexto = geminiResult.candidates?.[0]?.content?.parts?.[0]?.text || "";
      }
    } catch (e) {
      console.warn("Falha ao otimizar prompt com Gemini, usando fallback estático:", e);
    }

    if (!promptTexto) {
      promptTexto = `A beautiful, extremely cute, friendly, colorful and childish 3D cartoon monster designed for kids, full body view, centered on a neutral studio background, realistic hyper-detailed textures like plush, slime, shiny fur, soft leather or glossy scales. Characteristics: its head is ${caracteristicas.cabeca || 'round and soft'}, its hair is ${caracteristicas.cabelo || 'none'}, its eyes are ${caracteristicas.olhos || 'big and happy'}, its ears are ${caracteristicas.orelhas || 'cute'}, horns are ${caracteristicas.chifre || 'none'}, arms are ${caracteristicas.braços || 'chubby'}, hands are ${caracteristicas.maos || 'little'}, claws are ${caracteristicas.garras || 'soft rubbery'}, legs are ${caracteristicas.pernas || 'short'}, belly is ${caracteristicas.barriga || 'big and bouncy'}, wings are ${caracteristicas.asas || 'none'}, tail is ${caracteristicas.cauda || 'none'}. Masterpiece, Pixar-style render, soft ambient lighting, vibrant cheerful colors, claymation aesthetic.`;
    }

    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/imagen-4.0-generate-001:predict?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instances: { prompt: promptTexto },
          parameters: { sampleCount: 1 }
        })
      });

      if (!response.ok) throw new Error("Erro ao gerar imagem");
      const result = await response.json();
      const base64Img = result.predictions?.[0]?.bytesBase64Encoded;
      
      if (base64Img) {
        setMonstrinhoImg(`data:image/png;base64,${base64Img}`);
        setTela('resultado');
        gerarNarracao("INCRÍVEL! NOSSO EXPERIMENTO FOI UM SUCESSO COMPLETO! VEJA SÓ QUE MONSTRINHO MARAVILHOSO ACABAMOS DE DAR VIDA!");
      } else {
        throw new Error("Nenhum dado de imagem recebido");
      }
    } catch (error) {
      if (retryCount < 3) {
        setTimeout(() => criarMonstrinho(retryCount + 1), 2000);
      } else {
        setStatusMsg("OH NÃO! A ENERGIA DO LABORATÓRIO CAIU. VAMOS TENTAR NOVAMENTE EM ALGUNS INSTANTES!");
        setTela('sala');
      }
    } finally {
      setGerandoImg(false);
    }
  };

  const compilarFichaGrafica = (callback) => {
    if (!monstrinhoImg) return;
    setGerandoFicha(true);

    const canvas = document.createElement('canvas');
    canvas.width = 1240; 
    canvas.height = 1754; 
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 14;
    ctx.strokeRect(35, 35, canvas.width - 70, canvas.height - 70);
    ctx.lineWidth = 4;
    ctx.strokeRect(55, 55, canvas.width - 110, canvas.height - 110);

    ctx.fillStyle = '#0F172A';
    ctx.textAlign = 'center';
    ctx.font = 'bold 55px sans-serif';
    ctx.fillText('DR. EDMUNDO WENDAL', canvas.width / 2, 130);
    ctx.font = 'bold 24px sans-serif';
    ctx.fillStyle = '#475569';
    ctx.fillText('FICHA OFICIAL DE RECONHECIMENTO DE MONSTRINHO', canvas.width / 2, 185);

    ctx.beginPath();
    ctx.moveTo(90, 230);
    ctx.lineTo(canvas.width - 90, 230);
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#0F172A';
    ctx.stroke();

    const imgObj = new Image();
    imgObj.crossOrigin = "anonymous";
    imgObj.src = monstrinhoImg;
    imgObj.onload = () => {
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 5;
      ctx.strokeRect(90, 310, 500, 500);
      ctx.drawImage(imgObj, 95, 315, 490, 490);
      
      ctx.fillStyle = '#0F172A';
      ctx.textAlign = 'center';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('RETRATO FALADO DO MONSTRINHO', 340, 290);
      ctx.font = 'bold 14px sans-serif';
      ctx.fillStyle = '#64748B';
      ctx.fillText('GERADO VIA FUSÃO MOLECULAR DE IA', 340, 840);

      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 5;
      ctx.strokeRect(650, 310, 500, 500);
      
      ctx.fillStyle = '#0F172A';
      ctx.textAlign = 'center';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('LISTA DE CARACTERÍSTICAS', 900, 290);

      ctx.textAlign = 'left';
      ctx.font = 'bold 15px sans-serif';
      let atrY = 365;
      const atributos = Object.keys(caracteristicas);
      
      atributos.forEach((atr) => {
        ctx.fillStyle = '#475569';
        const rotulo = atr.toUpperCase() + ':';
        ctx.fillText(rotulo, 680, atrY);
        
        ctx.fillStyle = '#0F172A';
        const valor = caracteristicas[atr] ? caracteristicas[atr].toUpperCase() : 'NÃO DESCRITO';
        ctx.fillText(valor, 820, atrY);
        
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 1;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(680, atrY + 12);
        ctx.lineTo(1120, atrY + 12);
        ctx.stroke();
        ctx.setLineDash([]); 
        
        atrY += 34;
      });

      ctx.fillStyle = '#0F172A';
      ctx.textAlign = 'center';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText('PREENCHER À MÃO NA SALA DE AULA', canvas.width / 2, 920);

      ctx.textAlign = 'left';
      ctx.font = 'bold 18px sans-serif';
      
      ctx.fillText(`SALA / TURMA: ${sala || '___________________________'}`, 90, 990);
      ctx.fillText(`DATA DO EXPERIMENTO: ${new Date().toLocaleDateString('pt-BR')}`, 680, 990);

      ctx.fillText('NOMES DOS CIENTISTAS DO LABORATÓRIO:', 90, 1070);
      
      ctx.font = 'bold 20px sans-serif';
      let nomeY = 1140;
      for (let i = 0; i < 4; i++) {
        const nomeAluno = alunos[i] ? alunos[i].toUpperCase() : '__________________________________________________________________';
        ctx.fillText(`${i + 1}.  ${nomeAluno}`, 120, nomeY);
        nomeY += 60;
      }

      if (qrCodeUrl) {
        const qrImg = new Image();
        qrImg.src = qrCodeUrl;
        qrImg.onload = () => {
          ctx.drawImage(qrImg, 90, 1420, 200, 200);
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 2;
          ctx.strokeRect(90, 1420, 200, 200);
          
          ctx.fillStyle = '#0F172A';
          ctx.font = 'bold 14px sans-serif';
          ctx.fillText('LEIA O QR CODE PARA VER', 310, 1500);
          ctx.fillText('O SEU MONSTRINHO NO CELULAR', 310, 1530);

          renderizarRodape();
        };
      } else {
        renderizarRodape();
      }

      function renderizarRodape() {
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(90, 1640);
        ctx.lineTo(canvas.width - 90, 1640);
        ctx.stroke();

        ctx.fillStyle = '#64748B';
        ctx.font = 'bold 14px sans-serif';
        ctx.fillText('LABORATÓRIO DO DOUTOR EDMUNDO WENDAL', 90, 1685);
        ctx.textAlign = 'right';
        ctx.fillText('SISTEMA IMPRESSO DE COMPARTILHAMENTO DE IA', canvas.width - 90, 1685);

        const dadosUrl = canvas.toDataURL('image/png');
        const dadosUrlJpg = canvas.toDataURL('image/jpeg', 0.9);
        setFichaCompiladaUrl(dadosUrl);
        setFichaCompiladaJpgUrl(dadosUrlJpg);
        setGerandoFicha(false);
        setMostrarCentralImpressao(true);
        if (callback) callback(dadosUrl);
      }
    };
  };

  const baixarJPGNativo = () => {
    if (!fichaCompiladaJpgUrl) {
      compilarFichaGrafica(() => baixarJPGNativo());
      return;
    }
    try {
      const link = document.createElement('a');
      link.href = fichaCompiladaJpgUrl;
      link.download = `FICHA-MONSTRINHO-${sala || 'GRUPO'}.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setStatusMsg("SUCESSO: IMAGEM JPG SALVA E BAIXADA COM SUCESSO!");
      setTimeout(() => setStatusMsg(""), 4000);
    } catch (err) {
      console.error("ERRO AO BAIXAR JPG:", err);
      setStatusMsg("ERRO AO GERAR E SALVAR JPG.");
    }
  };

  const baixarPDFNativo = (dadosUrlOpcional) => {
    const urlParaUsar = dadosUrlOpcional || fichaCompiladaUrl;
    
    if (!urlParaUsar) {
      compilarFichaGrafica((urlGerado) => baixarPDFNativo(urlGerado));
      return;
    }

    if (!window.jspdf) {
      setStatusMsg("ERRO: O MÓDULO PDF AINDA ESTÁ CARREGANDO. AGUARDE UM SEGUNDO!");
      setTimeout(() => setStatusMsg(""), 4000);
      return;
    }

    try {
      const { jsPDF } = window.jspdf;
      const doc = new jsPDF('p', 'mm', 'a4');
      doc.addImage(urlParaUsar, 'PNG', 0, 0, 210, 297);
      
      const nomeFicha = `FICHA-MONSTRINHO-${sala || 'EDMUNDO'}.pdf`;
      doc.save(nomeFicha);
      setStatusMsg("SUCESSO: ARQUIVO PDF GERADO E SALVO COM SUCESSO!");
      setTimeout(() => setStatusMsg(""), 4000);
    } catch (err) {
      console.error("ERRO AO GERAR PDF CLIENT-SIDE:", err);
      setStatusMsg("ERRO AO CRIAR ARQUIVO PDF. TENTE BAIXAR COMO IMAGEM PNG!");
    }
  };

  const executarImpressaoFisica = () => {
    setStatusMsg("GERANDO IMAGEM JPG E ABRINDO JANELA DE IMPRESSÃO...");
    
    compilarFichaGrafica((urlGerada) => {
      const imgUrl = urlGerada || fichaCompiladaJpgUrl || fichaCompiladaUrl;
      if (!imgUrl) {
        setStatusMsg("ERRO AO GERAR ARQUIVO DE IMAGEM PARA IMPRESSÃO.");
        return;
      }

      // Método Principal: Abre uma nova janela limpa com o JPG de alta definição e aciona o print automaticamente
      const win = window.open("", "_blank");
      if (win) {
        win.document.write(`
          <!DOCTYPE html>
          <html>
            <head>
              <title>IMPRIMIR - LAB DR. EDMUNDO</title>
              <style>
                html, body {
                  margin: 0;
                  padding: 0;
                  width: 100%;
                  height: 100%;
                  display: flex;
                  justify-content: center;
                  align-items: center;
                  background-color: #ffffff;
                }
                img {
                  max-width: 100%;
                  max-height: 100%;
                  object-fit: contain;
                }
                @page {
                  size: A4 portrait;
                  margin: 0;
                }
              </style>
            </head>
            <body>
              <img src="${imgUrl}" onload="setTimeout(function() { window.print(); window.close(); }, 500);" />
            </body>
          </html>
        `);
        win.document.close();
        setStatusMsg("JANELA DE IMPRESSÃO DO JPG INICIADA COM SUCESSO!");
      } else {
        // Método de Contingência: Iframe Sandbox Bypass caso o navegador bloqueie janelas popup
        let iframeExistente = document.getElementById('iframe-impressao-bypass');
        if (iframeExistente) iframeExistente.remove();

        const iframe = document.createElement('iframe');
        iframe.id = 'iframe-impressao-bypass';
        iframe.style.position = 'fixed';
        iframe.style.right = '0';
        iframe.style.bottom = '0';
        iframe.style.width = '0px';
        iframe.style.height = '0px';
        iframe.style.border = '0px';
        document.body.appendChild(iframe);

        const pri = iframe.contentWindow || iframe.contentDocument;
        pri.document.open();
        pri.document.write(`
          <!DOCTYPE html>
          <html>
            <head>
              <style>
                body { margin: 0; padding: 0; background: white; text-align: center; }
                img { width: 100%; height: auto; display: block; object-fit: contain; }
                @page { size: A4 portrait; margin: 0mm; }
              </style>
            </head>
            <body>
              <img src="${imgUrl}" onload="setTimeout(function(){ window.print(); }, 500);" />
            </body>
          </html>
        `);
        pri.document.close();
        setStatusMsg("IMPRIMINDO MODELO AUTOMATIZADO COM SUCESSO!");
      }
    });

    setTimeout(() => setStatusMsg(""), 6000);
  };

  const obterTextoFicha = () => {
    const nomesAlunos = alunos.filter(Boolean).join(', ') || 'CIENTISTAS';
    const dataExp = new Date().toLocaleDateString('pt-BR');
    return `🔬 LAB DR. EDMUNDO 🔬\nMONSTRINHO CRIADO\n\nCIENTISTAS: ${nomesAlunos}\nSALA: ${sala || 'PADRAO'}\nDATA: ${dataExp}\n\n-- CORPO --\nCABECA: ${caracteristicas.cabeca || 'PADRAO'}\nCABELO: ${caracteristicas.cabelo || 'PADRAO'}\nOLHOS: ${caracteristicas.olhos || 'PADRAO'}\nORELHAS: ${caracteristicas.orelhas || 'PADRAO'}\nCHIFRE: ${caracteristicas.chifre || 'NENHUM'}\nBRACOS: ${caracteristicas.braços || 'PADRAO'}\nMAOS: ${caracteristicas.maos || 'PADRAO'}\nGARRAS: ${caracteristicas.garras || 'PADRAO'}\nPERNAS: ${caracteristicas.pernas || 'PADRAO'}\nBARRIGA: ${caracteristicas.barriga || 'PADRAO'}\nASAS: ${caracteristicas.asas || 'NENHUMAS'}\nCAUDA: ${caracteristicas.cauda || 'NENHUMA'}`;
  };

  const reiniciarExperimento = () => {
    setCaracteristicas({
      cabeca: '', cabelo: '', olhos: '', orelhas: '', chifre: '',
      braços: '', maos: '', garras: '', pernas: '', barriga: '',
      asas: '', cauda: ''
    });
    setMonstrinhoImg(null);
    setFichaCompiladaUrl(null);
    setFichaCompiladaJpgUrl(null);
    setMostrarCentralImpressao(false);
    setTela('inicial');
    gerarNarracao(TEXTO_INTRODUCAO);
  };

  return (
    <div className="main-container w-screen h-screen overflow-hidden bg-slate-950 text-white font-sans flex flex-col justify-between p-3 relative select-none">
      
      <audio ref={audioRef} onEnded={() => setAudioTocando(false)} />

      {/* PAINEL CENTRAL COM BORDA NEON VERDE-ESMERALDA */}
      <div className="class-no-print flex-1 flex flex-col justify-between h-full max-h-full border-4 border-emerald-500 shadow-[0_0_30px_rgba(16,185,129,0.35)] rounded-3xl p-4 bg-slate-950/80 overflow-hidden">
        
        {/* TELA INICIAL */}
        {tela === 'inicial' && (
          <div className="flex-1 flex flex-col md:flex-row items-center justify-around gap-6 h-full max-h-full overflow-hidden animate-fadeIn">
            
            {/* Lado Esquerdo: Doutor Edmundo */}
            <div className="flex flex-col items-center justify-center bg-slate-900/60 border-2 border-emerald-500/30 p-6 rounded-3xl shadow-xl w-full md:w-1/3 h-[95%] relative">
              <div className="absolute -top-4 bg-emerald-500 text-slate-950 px-6 py-1 rounded-full text-xs font-black tracking-widest shadow-lg">
                DR. EDMUNDO WENDAL
              </div>
              
              <svg className="w-40 h-40 md:w-56 md:h-56 animate-pulse" viewBox="0 0 200 200">
                <path d="M40 70 C 20 20, 80 -10, 100 40 C 120 -10, 180 20, 160 70 C 180 90, 170 120, 150 110 C 130 140, 70 140, 50 110 C 30 120, 20 90, 40 70 Z" fill="#a7f3d0" />
                <path d="M50 75 C 35 35, 85 10, 100 45 C 115 10, 165 35, 150 75 C 165 95, 155 115, 140 105 C 125 130, 75 130, 60 105 C 45 115, 35 95, 50 75 Z" fill="#34d399" />
                <circle cx="50" cy="100" r="12" fill="#fed7aa" />
                <circle cx="150" cy="100" r="12" fill="#fed7aa" />
                <circle cx="100" cy="100" r="45" fill="#ffedd5" />
                <path d="M 95 95 Q 85 115 100 115 Q 115 115 105 95 Z" fill="#fdbb2d" stroke="#ea580c" strokeWidth="2" />
                <circle cx="80" cy="90" r="18" fill="none" stroke="#334155" strokeWidth="4" />
                <circle cx="80" cy="90" r="14" fill="#67e8f9" fillOpacity="0.4" />
                <circle cx="120" cy="90" r="18" fill="none" stroke="#334155" strokeWidth="4" />
                <circle cx="120" cy="90" r="14" fill="#67e8f9" fillOpacity="0.4" />
                <line x1="98" y1="90" x2="102" y2="90" stroke="#334155" strokeWidth="4" />
                <circle cx="82" cy="88" r="4" fill="#000" />
                <circle cx="118" cy="92" r="4" fill="#000" />
                <path d="M 75 112 Q 100 125 125 112" stroke="#ea580c" strokeWidth="4" fill="none" />
                <path d="M 85 125 Q 100 135 115 125" stroke="#34d399" strokeWidth="3" fill="none" />
              </svg>
              
              <button 
                onClick={alternarAudio} 
                className={`mt-4 px-5 py-2 rounded-full font-black text-xs tracking-widest flex items-center gap-2 transition-transform active:scale-95 ${audioTocando ? 'bg-emerald-500 text-slate-950 animate-bounce' : 'bg-slate-800 text-emerald-400 border border-emerald-500/40'}`}
              >
                {audioTocando ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                {audioTocando ? "OUVINDO DR. EDMUNDO" : "ESCUTAR INTRODUÇÃO"}
              </button>
            </div>

            {/* Lado Direito: Descrição e Painel de Alunos */}
            <div className="flex-1 flex flex-col justify-between h-[95%] bg-slate-900/40 border border-slate-800 p-5 rounded-3xl overflow-hidden">
              <div className="space-y-3">
                <h1 className="text-3xl md:text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-cyan-300 tracking-wider text-center md:text-left">
                  LABORATÓRIO DE MONSTRINHOS
                </h1>
                
                <div className="bg-slate-950/80 p-4 rounded-2xl border border-emerald-500/20 text-emerald-300 font-bold text-xs md:text-sm leading-relaxed text-justify tracking-wide">
                  "{TEXTO_INTRODUCAO}"
                </div>
              </div>

              {/* Configuração de Participantes */}
              <div className="bg-slate-950/50 p-3 rounded-2xl border border-slate-800">
                <span className="text-[10px] text-slate-400 font-black tracking-widest block mb-2 uppercase">QUEM SÃO OS CIENTISTAS HOJE? (ATÉ 4 CRIANÇAS)</span>
                <div className="grid grid-cols-2 gap-2">
                  {alunos.map((aluno, index) => (
                    <div key={index} className="flex items-center bg-slate-900/80 rounded-xl border border-slate-800 px-3 py-1.5 focus-within:border-emerald-500">
                      <UserPlus className="w-3.5 h-3.5 text-emerald-500 mr-2 shrink-0" />
                      <input 
                        type="text" 
                        placeholder={`CIENTISTA ${index + 1}`} 
                        value={aluno}
                        onChange={(e) => {
                          const novos = [...alunos];
                          novos[index] = e.target.value.toUpperCase();
                          setAlunos(novos);
                        }}
                        className="bg-transparent text-xs font-bold placeholder-slate-700 focus:outline-none w-full text-white uppercase"
                      />
                    </div>
                  ))}
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <input 
                    type="text" 
                    placeholder="SALA / TURMA (EX: 2º ANO A)" 
                    value={sala}
                    onChange={(e) => setSala(e.target.value.toUpperCase())}
                    className="bg-slate-900/80 rounded-xl border border-slate-800 px-3 py-1.5 focus:outline-none focus:border-emerald-500 text-xs font-bold text-white placeholder-slate-700 uppercase"
                  />
                  <div className="bg-slate-900/80 rounded-xl border border-slate-800 px-3 py-1.5 text-xs font-bold text-slate-400 flex items-center justify-between">
                    <span>DATA:</span>
                    <span className="text-white">{new Date().toLocaleDateString('pt-BR')}</span>
                  </div>
                </div>
              </div>

              <button 
                onClick={() => {
                  setTela('sala');
                  gerarNarracao("SALA DE EXPERIMENTOS LIBERADA! TOQUEM NAS PARTES DO CORPO E USEM O TECLADO VIRTUAL DE TOQUE PARA ESCREVER!");
                }}
                className="w-full bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-slate-950 font-black text-lg py-3 rounded-2xl shadow-xl shadow-emerald-950/50 transition-all hover:scale-[1.01] active:scale-95 tracking-widest flex items-center justify-center gap-2"
              >
                <FlaskConical className="w-5 h-5 animate-bounce" />
                ENTRAR NA SALA DE EXPERIMENTOS
              </button>
            </div>
          </div>
        )}

        {/* TELA DE EXPERIMENTOS (SALA DE CRIAÇÃO) */}
        {tela === 'sala' && (
          <div className="flex-1 flex flex-col justify-between h-full max-h-full gap-2 overflow-hidden animate-fadeIn">
            
            {/* Cabeçalho Compacto */}
            <div className="flex items-center justify-between bg-slate-900/80 p-2 rounded-2xl border border-slate-800 shrink-0">
              <div className="flex items-center gap-2">
                <FlaskConical className="w-6 h-6 text-emerald-400" />
                <div>
                  <h2 className="text-sm font-black tracking-widest text-emerald-400">PAINEL DE CRIAÇÃO DO MONSTRINHO</h2>
                  <p className="text-[8px] text-slate-400 font-bold tracking-wider uppercase">TOQUE NO CAMPO E ESCREVA USANDO O TECLADO DE TOQUE ABAIXO</p>
                </div>
              </div>
              <div className="flex items-center gap-2 bg-slate-950 px-2.5 py-1 rounded-xl border border-emerald-500/20 text-[9px] font-bold text-emerald-300">
                <Users className="w-3 h-3" />
                <span>CIENTISTAS: {alunos.filter(Boolean).join(', ') || 'GRUPO'}</span>
              </div>
            </div>

            {/* Grid de Atributos e Sugestões do Doutor */}
            <div className="flex-1 grid grid-cols-12 gap-2.5 min-h-0 overflow-hidden">
              
              {/* Painel de Inputs (Grid Simétrico 4x3) */}
              <div className="col-span-9 bg-slate-950/40 border border-slate-800 rounded-2xl p-2 grid grid-cols-4 gap-2 overflow-hidden items-center">
                
                {/* Atributos mapeados com inputs readOnly estritos */}
                {Object.keys(caracteristicas).map((key) => {
                  const labelOpcional = ['chifre', 'asas', 'cauda'].includes(key);
                  return (
                    <div 
                      key={key}
                      onClick={() => setCampoAtivo(key)}
                      className={`p-1.5 rounded-xl border transition-all cursor-pointer relative flex flex-col justify-between h-full min-h-[50px] ${campoAtivo === key ? 'bg-emerald-950/40 border-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.2)]' : 'bg-slate-950/60 border-slate-900 hover:border-slate-800'}`}
                    >
                      <div className="flex justify-between items-center w-full">
                        <span className="text-[8px] font-black text-slate-400 tracking-widest uppercase block">{key === 'maos' ? 'MÃOS' : key === 'bracos' ? 'BRAÇOS' : key.toUpperCase()} {labelOpcional ? '' : '*'}</span>
                        {labelOpcional && <span className="text-[6px] font-black text-cyan-400 tracking-widest uppercase">OPCIONAL</span>}
                      </div>
                      <input 
                        type="text" 
                        value={caracteristicas[key]}
                        readOnly={true} 
                        placeholder="TOQUE E ESCREVA..."
                        className="bg-transparent text-xs font-bold w-full text-emerald-300 mt-0.5 focus:outline-none placeholder-slate-800 uppercase cursor-pointer"
                      />
                    </div>
                  );
                })}

              </div>

              {/* Painel Lateral de Sugestões */}
              <div className="col-span-3 bg-slate-900/50 border border-slate-800 rounded-2xl p-2 flex flex-col justify-between h-full overflow-hidden">
                <div className="space-y-1.5 flex-1 overflow-hidden flex flex-col">
                  <div className="text-center p-1 border border-emerald-500/20 rounded-xl bg-slate-950/40">
                    <span className="text-[8px] font-black text-emerald-400 uppercase tracking-widest block">💡 SUGESTÕES DE TEXTURA</span>
                  </div>
                  
                  <div className="flex-1 overflow-y-auto no-scrollbar flex flex-wrap gap-1 content-start py-0.5">
                    {SUGESTOES.map((sugestao) => (
                      <button
                        key={sugestao}
                        onClick={() => aplicarSugestao(sugestao)}
                        className="flex-grow bg-slate-950 border border-slate-800 text-slate-300 hover:bg-emerald-500 hover:text-white transition-all px-1.5 py-1 rounded-lg text-[8px] font-black tracking-widest active:scale-95 text-center"
                      >
                        + {sugestao}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-slate-950/80 p-1 rounded-xl border border-slate-800 text-center mt-1 shrink-0">
                  <span className="text-[7px] font-black tracking-widest text-slate-500 block uppercase">SELECIONADO:</span>
                  <span className="text-[10px] font-black text-emerald-400 tracking-widest uppercase block mt-0.5">{campoAtivo}</span>
                </div>
              </div>

            </div>

            {/* TECLADO VIRTUAL INTEGRADO (ALTURA OTIMIZADA PARA DEDOS GRANDES) */}
            <div className="flex items-stretch gap-3 h-[135px] max-h-[135px] shrink-0 mt-0.5">
              
              <div className="flex-1 bg-slate-900/95 border-2 border-slate-800 p-2 rounded-2xl flex flex-col gap-1.5 justify-between shadow-xl">
                
                {/* Fileira 1 */}
                <div className="flex justify-center gap-1.5">
                  {['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'].map((letra) => (
                    <button
                      key={letra}
                      onClick={() => lidarComBotaoTeclado(letra)}
                      className="flex-1 h-9.5 bg-slate-850 hover:bg-slate-700 active:bg-emerald-500 active:text-slate-950 border border-slate-700 rounded-lg font-black text-base transition-all flex items-center justify-center active:scale-90 shadow-md"
                    >
                      {letra}
                    </button>
                  ))}
                </div>

                {/* Fileira 2 */}
                <div className="flex justify-center gap-1.5">
                  {['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Ç'].map((letra) => (
                    <button
                      key={letra}
                      onClick={() => lidarComBotaoTeclado(letra)}
                      className="flex-1 h-9.5 bg-slate-850 hover:bg-slate-700 active:bg-emerald-500 active:text-slate-950 border border-slate-700 rounded-lg font-black text-base transition-all flex items-center justify-center active:scale-90 shadow-md"
                    >
                      {letra}
                    </button>
                  ))}
                </div>

                {/* Fileira 3 */}
                <div className="flex justify-center gap-1.5">
                  {['Z', 'X', 'C', 'V', 'B', 'N', 'M'].map((letra) => (
                    <button
                      key={letra}
                      onClick={() => lidarComBotaoTeclado(letra)}
                      className="flex-1 h-9.5 bg-slate-850 hover:bg-slate-700 active:bg-emerald-500 active:text-slate-950 border border-slate-700 rounded-lg font-black text-base transition-all flex items-center justify-center active:scale-90 shadow-md"
                    >
                      {letra}
                    </button>
                  ))}
                  <button
                    onClick={() => lidarComBotaoTeclado('APAGAR')}
                    className="flex-initial w-24 h-9.5 bg-red-600 hover:bg-red-500 active:bg-red-400 text-white rounded-lg font-black text-xs transition-all flex items-center justify-center gap-1 active:scale-90 shadow-md uppercase"
                  >
                    <Delete className="w-3.5 h-3.5" />
                    APAGAR
                  </button>
                </div>

                {/* Fileira 4: Espaço e Linha Completa de Acentos */}
                <div className="flex justify-between items-center gap-2">
                  <button
                    onClick={() => lidarComBotaoTeclado('LIMPAR')}
                    className="flex-initial w-20 h-8 bg-slate-950 border border-slate-800 text-red-400 font-black text-[10px] tracking-wider rounded-lg transition-all active:scale-95"
                  >
                    LIMPAR
                  </button>
                  
                  <button
                    onClick={() => lidarComBotaoTeclado('ESPAÇO')}
                    className="flex-1 h-8 bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-black text-sm tracking-widest rounded-lg transition-all active:scale-95 shadow-md uppercase border border-emerald-500/20"
                  >
                    ESPAÇO
                  </button>

                  {/* Dock Dedicado de Acentos */}
                  <div className="flex gap-1 shrink-0 bg-slate-950 p-1 rounded-lg border border-slate-800">
                    {['Á', 'É', 'Í', 'Ó', 'Ú', 'Â', 'Ê', 'Ô', 'Ã', 'Õ'].map((acento) => (
                      <button
                        key={acento}
                        onClick={() => lidarComBotaoTeclado(acento)}
                        className="w-[30px] h-[30px] bg-slate-850 active:bg-cyan-400 active:text-slate-950 text-cyan-400 rounded-md font-black text-xs transition-all flex items-center justify-center active:scale-90"
                      >
                        {acento}
                      </button>
                    ))}
                  </div>
                </div>

              </div>

              {/* DOCK LATERAL DE AÇÕES */}
              <div className="w-[180px] flex flex-col justify-between gap-1.5 shrink-0">
                <button
                  onClick={() => criarMonstrinho()}
                  className="flex-1 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs rounded-2xl tracking-widest active:scale-95 transition-all shadow-md shadow-emerald-950/40 flex flex-col items-center justify-center gap-1 uppercase border border-emerald-400/40"
                >
                  <Sparkles className="w-5 h-5 animate-pulse text-slate-950" />
                  GERAR MONSTRINHO!
                </button>

                <button
                  onClick={() => {
                    setTela('inicial');
                    gerarNarracao(TEXTO_INTRODUCAO);
                  }}
                  className="h-8 bg-slate-900 border border-slate-855 hover:bg-slate-850 text-slate-400 font-black rounded-lg active:scale-95 transition-all text-[9px] tracking-wider uppercase flex items-center justify-center"
                >
                  VOLTAR
                </button>
              </div>

            </div>

          </div>
        )}

        {/* TELA DE PROCESSAMENTO */}
        {tela === 'gerando' && (
          <div className="flex-1 flex flex-col items-center justify-center h-full max-h-full space-y-4">
            <div className="relative flex items-center justify-center">
              <div className="w-32 h-32 border-4 border-emerald-500/20 border-t-emerald-500 rounded-full animate-spin"></div>
              <div className="absolute w-24 h-24 border-4 border-cyan-500/20 border-b-cyan-500 rounded-full animate-spin-reverse"></div>
              <div className="absolute">
                <FlaskConical className="w-10 h-10 text-emerald-400 animate-bounce" />
              </div>
            </div>

            <div className="text-center space-y-1 max-w-xl">
              <h2 className="text-xl font-black text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-cyan-400 tracking-widest animate-pulse uppercase">
                FUSÃO MOLECULAR EM ANDAMENTO
              </h2>
              <p className="text-[10px] font-black text-emerald-300 tracking-widest uppercase leading-relaxed">
                A INTELIGÊNCIA ARTIFICIAL DO DR. EDMUNDO ESTÁ ANALISANDO SUAS PALAVRAS E CRIANDO SEU MONSTRINHO REALISTA!
              </p>
            </div>
          </div>
        )}

        {/* TELA DO RESULTADO FINAL */}
        {tela === 'resultado' && (
          <div className="flex-1 flex flex-col md:flex-row gap-4 h-full max-h-full items-center justify-between min-h-0 overflow-hidden animate-fadeIn">
            
            {/* Lado Esquerdo: Incubadora */}
            <div className="flex-1 bg-slate-900/60 border-2 border-emerald-500/30 rounded-3xl p-4 flex flex-col justify-between items-center h-[95%] relative w-full md:w-1/2">
              <div className="absolute -top-4 bg-emerald-500 text-slate-950 px-6 py-1 rounded-full text-xs font-black tracking-widest shadow-lg uppercase">
                CÂMARA DE INCUBÇÃO
              </div>

              <div className="w-full flex-1 flex items-center justify-center bg-slate-950/80 rounded-2xl border border-slate-800 overflow-hidden relative group p-2 mt-2">
                {monstrinhoImg ? (
                  <img 
                    src={monstrinhoImg} 
                    alt="MONSTRINHO GERADO" 
                    className="max-h-full max-w-full rounded-xl object-contain shadow-2xl transition-transform duration-500 hover:scale-105"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-slate-500">
                    <QuestionIcon className="w-12 h-12 text-slate-700 animate-bounce mb-2" />
                    <span className="text-[10px] font-black tracking-widest uppercase">MONSTRINHO NÃO ENCONTRADO</span>
                  </div>
                )}
              </div>

              <div className="mt-2 text-center">
                <span className="text-[8px] font-black text-emerald-400 tracking-widest uppercase block">CRIADORES</span>
                <h3 className="text-sm font-black tracking-wide text-white uppercase truncate max-w-full">
                  {alunos.filter(Boolean).join(', ') || 'GRUPO DE CIENTISTAS'}
                </h3>
              </div>
            </div>

            {/* Lado Direito: Atributos e Ações */}
            <div className="flex-1 flex flex-col justify-between h-[95%] w-full md:w-1/2 bg-slate-900/40 border border-slate-800 p-4 rounded-3xl overflow-hidden">
              
              <div className="space-y-2 flex-1 overflow-y-auto no-scrollbar pr-1">
                <h2 className="text-lg font-black text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-cyan-300 tracking-widest uppercase text-center border-b border-slate-800 pb-1.5">
                  FICHA DE ATRIBUTOS
                </h2>

                <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                  {Object.entries(caracteristicas).map(([part, desc]) => (
                    <div key={part} className="bg-slate-950/80 p-1.5 rounded-xl border border-slate-800 flex flex-col">
                      <span className="text-[7px] font-black text-slate-500 uppercase tracking-widest">{part}</span>
                      <span className="font-bold text-emerald-300 uppercase mt-0.5 tracking-wider truncate">
                        {desc || 'NÃO DEFINIDO'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* DOCK DE IMPRESSÃO */}
              <div className="mt-3 flex flex-col gap-1.5">
                <button
                  onClick={executarImpressaoFisica}
                  disabled={gerandoFicha}
                  className="w-full bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-sm py-3 rounded-xl tracking-widest active:scale-95 transition-all flex items-center justify-center gap-2 shadow-lg shadow-cyan-950/40 uppercase"
                >
                  {gerandoFicha ? (
                    <>
                      <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin"></div>
                      GERANDO IMAGEM...
                    </>
                  ) : (
                    <>
                      <Printer className="w-5 h-5 animate-pulse" />
                      ABRIR DIÁLOGO DE IMPRESSÃO (JPG)
                    </>
                  )}
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={baixarJPGNativo}
                    className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs py-2 rounded-xl tracking-widest active:scale-95 transition-all flex items-center justify-center gap-1 uppercase"
                  >
                    <Download className="w-4 h-4" />
                    SALVAR JPG
                  </button>

                  <button
                    onClick={() => baixarPDFNativo()}
                    className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs py-2 rounded-xl tracking-widest active:scale-95 transition-all flex items-center justify-center gap-1 uppercase border border-indigo-400/20"
                  >
                    <FileText className="w-4 h-4" />
                    SALVAR PDF
                  </button>
                </div>

                <button
                  onClick={reiniciarExperimento}
                  className="w-full bg-slate-955 hover:bg-slate-900 text-slate-400 border border-slate-850 font-black text-[10px] py-1.5 rounded-xl tracking-widest active:scale-95 transition-all flex items-center justify-center gap-1 uppercase"
                >
                  <RotateCcw className="w-3 h-3" />
                  NOVO EXPERIMENTO
                </button>
              </div>
            </div>

          </div>
        )}

      </div>

      {/* RODAPÉ DO LABORATÓRIO */}
      <div className="h-5 flex items-center justify-between border-t border-slate-900 mt-2 text-[9px] text-slate-500 font-bold tracking-widest">
        <span>SALA DE EXPERIMENTOS DO DR. EDMUNDO © 2026</span>
        <span>OTIMIZADO PARA MESA TÁTIL INTERATIVA</span>
      </div>

    </div>
  );
}