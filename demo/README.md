# ReCoTurn 0.1.29 no navegador

A demo existente agora mostra a impressão de cada participante. Imprimir não pede nem concede a vez.

No Terminal:

```sh
cd <path-to-recoturn>
python3 -m http.server 8766 --bind 127.0.0.1
```

Abra [a sala](http://127.0.0.1:8766/demo/). Encerre com Ctrl+C. Abrir o HTML por duplo clique pode bloquear módulos ES.

Simulação em memória, três nomes fixos, decisões manuais. Sem áudio, modelos ou conexão com a Oficina.

## Fluxo original

Peça a vez para Lia, Rui e Bia. Retire Bia. Conceda a Lia e ceda sem iniciar. Conceda a Rui, inicie e ceda. A sala fica livre com nove eventos e um único início. Reiniciar descarta a sessão.

[Verificação automática](http://127.0.0.1:8766/demo/check.html) executa esses cliques, os três casos de retorno e a concessão com retorno ainda pendente.

## Retorno opcional

Peça a vez para Lia, clique em **Conceder** e selecione Rui em **Titular anterior**. O padrão **Sem retorno** mantém o fluxo original. Reinicie entre os três casos.

1. **Ceder** antes de iniciar: desistência sem reserva. Ver [return-before.png](return-before.png).
2. **Iniciar → Ceder → Ainda relevante**: Rui aparece como candidato, sem receber a vez. Ver [return-yes.png](return-yes.png).
3. **Iniciar → Ceder → Sem relevância**: a oportunidade encerra. Ver [return-no.png](return-no.png).

A interface não escolhe entre candidato, humano e fila.
