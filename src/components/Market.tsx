
.market-page {
  display: grid;
  gap: 12px;
  min-width: 0;
  color: #f5f7ff;
}

.market-page * {
  box-sizing: border-box;
}

.market-header {
  padding: 20px;
  border: 1px solid #34394a;
  border-radius: 20px;
  background: linear-gradient(135deg, #242b40, #11151e);
}

.market-header small {
  color: #e8ba63;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 2px;
}

.market-header h2 {
  margin: 8px 0;
  font-size: 28px;
}

.market-header p {
  margin: 6px 0 12px;
  color: #a4adbf;
  font-size: 13px;
}

.market-header span {
  color: #e8ba63;
  font-size: 12px;
}

.market-tabs {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 5px;
  padding: 4px;
  border-radius: 13px;
  background: #10141d;
  border: 1px solid #292e3a;
}

.market-tabs button {
  min-width: 0;
  padding: 12px 5px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: #929bad;
  font-size: 12px;
  font-weight: 700;
}

.market-tabs button.active {
  background: linear-gradient(135deg, #f1ce86, #bc893e);
  color: #17120a;
}

.market-search,
.market-filters select {
  width: 100%;
  min-width: 0;
  padding: 12px;
  border: 1px solid #303747;
  border-radius: 12px;
  background: #171c27;
  color: #f5f7ff;
  font-size: 13px;
  outline: none;
}

.market-search:focus {
  border-color: #e8ba63;
}

.market-filters {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.market-refresh {
  padding: 10px;
  background: #1b2130;
  border: 1px solid #343b4c;
  border-radius: 12px;
  color: #c4ccda;
  font-size: 12px;
}

.market-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.market-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  min-width: 0;
  padding: 12px 8px;
  border: 1px solid #343b4c;
  border-radius: 16px;
  background: linear-gradient(160deg, #222938, #11151e);
}

.market-card small {
  font-size: 10px;
  font-weight: 800;
  text-transform: uppercase;
}

.market-card h3 {
  margin: 0;
  font-size: 12px;
  text-align: center;
  overflow-wrap: anywhere;
}

.market-car {
  width: 100%;
  height: 100px;
  object-fit: contain;
}

.market-plate {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 36px;
  padding: 5px 3px;
  background: #f4f4f4;
  color: #111;
  border: 2px solid #151515;
  border-radius: 5px;
  font-size: clamp(10px, 3.2vw, 18px);
  font-weight: 800;
  white-space: nowrap;
  overflow: hidden;
}

.market-seller {
  width: 100%;
  color: #8d97aa;
  font-size: 10px;
  text-align: center;
  overflow-wrap: anywhere;
}

.market-price {
  color: #f1ce86;
  font-size: 15px;
  text-align: center;
  overflow-wrap: anywhere;
}

.market-buy {
  width: 100%;
  margin-top: auto;
  padding: 11px 5px;
  border: 0;
  border-radius: 10px;
  background: linear-gradient(135deg, #f4d18c, #c18b3b);
  color: #17120a;
  font-size: 12px;
  font-weight: 800;
}

.market-page button:disabled {
  opacity: .5;
  cursor: not-allowed;
}

.market-empty {
  padding: 35px 15px;
  text-align: center;
  color: #8d97aa;
  border: 1px dashed #343b4c;
  border-radius: 16px;
  font-size: 13px;
}

.market-error,
.market-notice {
  padding: 12px;
  border-radius: 12px;
  font-size: 12px;
  overflow-wrap: anywhere;
}

.market-error {
  background: #381b26;
  color: #ff8296;
}

.market-notice {
  background: #17362c;
  color: #71e6ad;
}

.market-overlay {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(0, 0, 0, .8);
  backdrop-filter: blur(7px);
}

.market-dialog {
  display: grid;
  gap: 14px;
  width: 100%;
  max-width: 360px;
  padding: 24px;
  border: 1px solid #b88d4b;
  border-radius: 24px;
  background: linear-gradient(145deg, #252b39, #11151e);
  text-align: center;
  box-shadow: 0 20px 70px #0008;
}

.market-dialog h3,
.market-dialog p {
  margin: 0;
}

.market-dialog p {
  color: #aab3c4;
  font-size: 13px;
}

.market-dialog strong {
  color: #f1ce86;
  font-size: 26px;
}

.market-cancel {
  padding: 12px;
  border: 1px solid #3b4355;
  border-radius: 10px;
  background: #222938;
  color: #c4ccda;
}
