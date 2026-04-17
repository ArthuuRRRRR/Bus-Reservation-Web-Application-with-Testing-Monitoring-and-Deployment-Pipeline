const { Builder, By, until } = require('selenium-webdriver');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');

const PORT = 3100;
const app = spawn(process.execPath, ['src/server.js'], {
  env: { ...process.env, PORT: String(PORT), DB_PATH: 'data/selenium.sqlite' },
  stdio: 'inherit'
});

async function attendre(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

(async () => {
  await attendre(1500);
  const driver = await new Builder().forBrowser('chrome').build();
  try {
    await driver.get(`http://localhost:${PORT}`);

    await driver.findElement(By.id('nom')).sendKeys('Selenium Test');
    await driver.findElement(By.id('email')).sendKeys(`selenium${Date.now()}@example.com`);
    await driver.findElement(By.xpath("//button[contains(., 'Ajouter')]")).click();
    await driver.wait(until.elementTextContains(driver.findElement(By.id('message')), 'Client ajoute'), 3000);

    await driver.findElement(By.id('date_depart')).sendKeys('2026-05-10 10:00');
    await driver.findElement(By.id('places')).sendKeys('3');
    await driver.findElement(By.id('prix')).sendKeys('70');
    await driver.findElement(By.xpath("//button[contains(., 'Ajouter trajet')]")).click();
    await driver.wait(until.elementTextContains(driver.findElement(By.id('message')), 'Trajet ajoute'), 3000);

    await driver.findElement(By.xpath("//button[contains(., 'Acheter billet')]")).click();
    await driver.wait(until.elementTextContains(driver.findElement(By.id('message')), 'Billet achete'), 3000);

    const page = await driver.getPageSource();
    assert.match(page, /Selenium Test/);
    console.log('Test Selenium termine avec succes.');
    await attendre(3000);
  } finally {
    await driver.quit();
    app.kill();
  }
})().catch(erreur => {
  app.kill();
  console.error(erreur);
  process.exit(1);
});
